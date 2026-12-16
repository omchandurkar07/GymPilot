import { SocialIconTile } from '@/components/auth/auth-ui';
import { useGoogleBrowserSignIn } from '@/components/auth/use-google-browser-sign-in';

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
  const { loading, signIn } = useGoogleBrowserSignIn({
    onRegistrationRequired,
    onError,
    onLoadingChange,
  });

  return (
    <SocialIconTile
      accessibilityLabel="Continue with Google"
      disabled={disabled}
      icon="google-color"
      iconColor={null}
      loading={loading}
      onPress={signIn}
    />
  );
}
