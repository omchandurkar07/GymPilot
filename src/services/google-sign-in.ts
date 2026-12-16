export function isNativeGoogleSignInAvailable() {
  return false;
}

export function isGoogleSignInConfigured() {
  return Boolean(
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
      process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim(),
  );
}

export function configureGoogleSignIn() {
  return isGoogleSignInConfigured();
}

export async function requestGoogleIdToken(): Promise<string | null> {
  throw new Error('Native Google sign-in is available in the GymPilot development build.');
}

export async function signOutFromGoogle() {}
