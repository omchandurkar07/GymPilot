import { makeRedirectUri, ResponseType, useAuthRequest } from 'expo-auth-session';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { useState } from 'react';
import { Platform } from 'react-native';

import { useSession } from '@/context/session-context';

maybeCompleteAuthSession();

const googleBrowserClientId =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
  (Platform.OS === 'android'
    ? process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim()
    : Platform.OS === 'ios'
      ? process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim()
      : undefined) ||
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
  '';

const redirectUri =
  process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_URI?.trim() ||
  makeRedirectUri({ scheme: 'gympilot', path: 'oauth/callback' });

const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
};

export function isGoogleBrowserSignInConfigured() {
  return Boolean(googleBrowserClientId);
}

export function useGoogleBrowserSignIn({
  onRegistrationRequired,
  onError,
  onLoadingChange,
}: {
  onRegistrationRequired: () => void;
  onError: (message: string | null) => void;
  onLoadingChange?: (loading: boolean) => void;
}) {
  const { signInWithSocialAuthorization } = useSession();
  const [loading, setLoading] = useState(false);
  const [request, , prompt] = useAuthRequest(
    {
      clientId: googleBrowserClientId || 'google-not-configured',
      responseType: ResponseType.Code,
      redirectUri,
      scopes: ['openid', 'email', 'profile'],
      usePKCE: true,
    },
    discovery,
  );

  async function signIn() {
    onError(null);
    if (!googleBrowserClientId || !request) {
      onError(
        Platform.OS === 'web'
          ? 'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in mobile/.env (and GOOGLE_CLIENT_IDS / GOOGLE_REDIRECT_URIS in backend/.env) to enable Google sign-in.'
          : 'Set EXPO_PUBLIC_GOOGLE_CLIENT_ID (or platform Google OAuth client ID) in mobile/.env to enable browser Google sign-in in Expo Go.',
      );
      return;
    }

    setLoading(true);
    onLoadingChange?.(true);
    try {
      const result = await prompt();
      if (result.type === 'error') {
        onError(result.params.error_description || 'The Google sign-in was not completed.');
        return;
      }
      if (result.type !== 'success') return;

      const code = result.params.code;
      if (!code || !request.codeVerifier) {
        onError('Google did not return a secure authorization code. Try again.');
        return;
      }

      const sessionStarted = await signInWithSocialAuthorization('google', {
        clientId: googleBrowserClientId,
        code,
        codeVerifier: request.codeVerifier,
        redirectUri: request.redirectUri,
      });
      if (!sessionStarted) onRegistrationRequired();
    } catch (signInError) {
      onError(signInError instanceof Error ? signInError.message : 'Unable to sign in with Google.');
    } finally {
      setLoading(false);
      onLoadingChange?.(false);
    }
  }

  return { loading, signIn };
}
