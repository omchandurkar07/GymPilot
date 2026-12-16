import { makeRedirectUri, ResponseType, useAuthRequest } from 'expo-auth-session';
import { maybeCompleteAuthSession } from 'expo-web-browser';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AuthError, SocialIconTile } from '@/components/auth/auth-ui';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { isGoogleBrowserSignInConfigured } from '@/components/auth/use-google-browser-sign-in';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import { useAppTheme } from '@/context/theme-context';
import type { SocialProvider } from '@/services/auth-api';
import { isGoogleSignInConfigured, isNativeGoogleSignInAvailable } from '@/services/google-sign-in';

maybeCompleteAuthSession();

const facebookAppId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID?.trim() || '';
const xClientId = process.env.EXPO_PUBLIC_X_CLIENT_ID?.trim() || '';
const defaultRedirectUri = makeRedirectUri({ scheme: 'gympilot', path: 'oauth/callback' });
const facebookRedirectUri =
  process.env.EXPO_PUBLIC_FACEBOOK_REDIRECT_URI?.trim() || defaultRedirectUri;
const xRedirectUri = process.env.EXPO_PUBLIC_X_REDIRECT_URI?.trim() || defaultRedirectUri;

const facebookDiscovery = {
  authorizationEndpoint: 'https://www.facebook.com/v22.0/dialog/oauth',
};
const xDiscovery = {
  authorizationEndpoint: 'https://x.com/i/oauth2/authorize',
};

export function SocialAuthButtons({
  onRegistrationRequired,
}: {
  onRegistrationRequired: () => void;
}) {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { signInWithSocialAuthorization } = useSession();
  const [loadingProvider, setLoadingProvider] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [facebookRequest, , promptFacebook] = useAuthRequest(
    {
      clientId: facebookAppId || 'facebook-not-configured',
      responseType: ResponseType.Code,
      redirectUri: facebookRedirectUri,
      scopes: ['public_profile', 'email'],
      usePKCE: true,
    },
    facebookDiscovery,
  );
  const [xRequest, , promptX] = useAuthRequest(
    {
      clientId: xClientId || 'x-not-configured',
      responseType: ResponseType.Code,
      redirectUri: xRedirectUri,
      scopes: ['users.read'],
      usePKCE: true,
    },
    xDiscovery,
  );

  async function beginSignIn(
    provider: Exclude<SocialProvider, 'google'>,
    clientId: string,
    request: typeof facebookRequest,
    prompt: typeof promptFacebook,
  ) {
    setError(null);
    if (!clientId || !request) {
      setError(
        provider === 'facebook'
          ? 'Set EXPO_PUBLIC_FACEBOOK_APP_ID in mobile/.env (and FACEBOOK_APP_ID / FACEBOOK_APP_SECRET in backend/.env) to enable Facebook sign-in.'
          : 'Set EXPO_PUBLIC_X_CLIENT_ID in mobile/.env (and X_CLIENT_ID / X_REDIRECT_URIS in backend/.env) to enable X sign-in.',
      );
      return;
    }

    setLoadingProvider(provider);
    try {
      const result = await prompt();
      if (result.type === 'error') {
        setError(result.params.error_description || 'The social sign-in was not completed.');
        return;
      }
      if (result.type !== 'success') return;

      const code = result.params.code;
      if (!code || !request.codeVerifier) {
        setError('The provider did not return a secure authorization code. Try again.');
        return;
      }

      const sessionStarted = await signInWithSocialAuthorization(provider, {
        clientId,
        code,
        codeVerifier: request.codeVerifier,
        redirectUri: request.redirectUri,
      });
      if (!sessionStarted) onRegistrationRequired();
    } catch (signInError) {
      setError(
        signInError instanceof Error ? signInError.message : 'Unable to sign in with this provider.',
      );
    } finally {
      setLoadingProvider(null);
    }
  }

  const googleConfigured = isNativeGoogleSignInAvailable()
    ? isGoogleSignInConfigured()
    : isGoogleBrowserSignInConfigured();
  const unconfigured = [
    !googleConfigured && 'Google',
    !facebookAppId && 'Facebook',
    !xClientId && 'X',
  ].filter(Boolean);

  return (
    <View>
      <AuthError message={error} />
      <View style={styles.tileRow}>
        <GoogleSignInButton
          disabled={Boolean(loadingProvider && loadingProvider !== 'google')}
          onError={setError}
          onLoadingChange={(loading) =>
            setLoadingProvider((current) => (loading ? 'google' : current === 'google' ? null : current))
          }
          onRegistrationRequired={onRegistrationRequired}
        />
        <SocialIconTile
          accessibilityLabel="Continue with Facebook"
          disabled={Boolean(loadingProvider && loadingProvider !== 'facebook')}
          icon="facebook"
          iconColor="#1877F2"
          loading={loadingProvider === 'facebook'}
          onPress={() => beginSignIn('facebook', facebookAppId, facebookRequest, promptFacebook)}
        />
        <SocialIconTile
          accessibilityLabel="Continue with X"
          disabled={Boolean(loadingProvider && loadingProvider !== 'x')}
          icon="x"
          iconColor="#111827"
          loading={loadingProvider === 'x'}
          onPress={() => beginSignIn('x', xClientId, xRequest, promptX)}
        />
      </View>
      {unconfigured.length > 0 && (
        <Text style={styles.note}>
          Configure {unconfigured.join(', ')} client IDs in mobile/.env and backend/.env to enable sign-in.
        </Text>
      )}
    </View>
  );
}

const styles = createThemedStyles({
  tileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  note: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 12,
    textAlign: 'center',
  },
});
