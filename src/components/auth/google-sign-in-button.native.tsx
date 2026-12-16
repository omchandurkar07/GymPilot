import { useEffect, useState } from 'react';

import { SocialIconTile } from '@/components/auth/auth-ui';
import { useGoogleBrowserSignIn } from '@/components/auth/use-google-browser-sign-in';
import { useSession } from '@/context/session-context';
import {
  configureGoogleSignIn,
  isGoogleSignInConfigured,
  isNativeGoogleSignInAvailable,
  requestGoogleIdToken,
} from '@/services/google-sign-in';

export function GoogleSignInButton({
  onRegistrationRequired,
  onError,
  onLoadingChange,
  disabled = false,
}: {
  onRegistrationRequired: () => void;
  onError: (message: string | null) => void;
  onLoadingChange?: (loading: boolean) => void;
  disabled?: boolean;
}) {
  const { signInWithGoogleIdToken } = useSession();
  const [nativeLoading, setNativeLoading] = useState(false);
  const nativeAvailable = isNativeGoogleSignInAvailable();
  const browserAuth = useGoogleBrowserSignIn({
    onRegistrationRequired,
    onError,
    onLoadingChange,
  });

  useEffect(() => {
    if (nativeAvailable) configureGoogleSignIn();
  }, [nativeAvailable]);

  async function signInNative() {
    onError(null);
    if (!isGoogleSignInConfigured()) {
      onError('Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in mobile/.env (and GOOGLE_CLIENT_IDS in backend/.env) to enable Google sign-in.');
      return;
    }

    setNativeLoading(true);
    onLoadingChange?.(true);
    try {
      const idToken = await requestGoogleIdToken();
      if (!idToken) return;
      const sessionStarted = await signInWithGoogleIdToken(idToken);
      if (!sessionStarted) onRegistrationRequired();
    } catch (signInError) {
      onError(signInError instanceof Error ? signInError.message : 'Unable to sign in with Google.');
    } finally {
      setNativeLoading(false);
      onLoadingChange?.(false);
    }
  }

  return (
    <SocialIconTile
      accessibilityLabel="Continue with Google"
      disabled={disabled}
      icon="google-color"
      iconColor={null}
      loading={nativeAvailable ? nativeLoading : browserAuth.loading}
      onPress={nativeAvailable ? signInNative : browserAuth.signIn}
    />
  );
}
