import { Platform, TurboModuleRegistry } from 'react-native';

type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || '';
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || '';
let configured = false;
let googleSignInModule: GoogleSignInModule | null = null;

function getGoogleSignInModule(): GoogleSignInModule | null {
  if (googleSignInModule) return googleSignInModule;
  if (TurboModuleRegistry.get('RNGoogleSignin') == null) return null;
  // Lazy-load so Expo Go does not crash at import time when the native module is absent.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  googleSignInModule = require('@react-native-google-signin/google-signin') as GoogleSignInModule;
  return googleSignInModule;
}

export function isNativeGoogleSignInAvailable() {
  return TurboModuleRegistry.get('RNGoogleSignin') != null;
}

export function isGoogleSignInConfigured() {
  return Boolean(
    webClientId && (Platform.OS !== 'ios' || iosClientId),
  );
}

export function configureGoogleSignIn() {
  if (!isGoogleSignInConfigured()) return false;
  const mod = getGoogleSignInModule();
  if (!mod) return false;
  if (!configured) {
    mod.GoogleSignin.configure({
      webClientId,
      ...(iosClientId ? { iosClientId } : {}),
      offlineAccess: false,
    });
    configured = true;
  }
  return true;
}

export async function requestGoogleIdToken(): Promise<string | null> {
  if (!isGoogleSignInConfigured()) {
    throw new Error(
      Platform.OS === 'ios'
        ? 'Set the Google Web and iOS client IDs in mobile/.env to enable Google sign-in.'
        : 'Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in mobile/.env to enable Google sign-in.',
    );
  }
  const mod = getGoogleSignInModule();
  if (!mod || !configureGoogleSignIn()) {
    throw new Error(
      'Native Google sign-in requires a GymPilot development build. Expo Go does not include this module.',
    );
  }

  try {
    await mod.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await mod.GoogleSignin.signIn();
    if (mod.isCancelledResponse(response)) return null;
    if (!mod.isSuccessResponse(response)) {
      throw new Error('Google sign-in did not return an account. Try again.');
    }
    if (!response.data.idToken) {
      throw new Error('Google did not return an ID token. Check the Web OAuth client ID.');
    }
    return response.data.idToken;
  } catch (error) {
    if (mod.isErrorWithCode(error)) {
      if (error.code === mod.statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === mod.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play Services is missing or needs an update.');
      }
      if (error.code === mod.statusCodes.IN_PROGRESS) {
        throw new Error('Google sign-in is already in progress.');
      }
    }
    throw error;
  }
}

export async function signOutFromGoogle() {
  const mod = getGoogleSignInModule();
  if (mod && configureGoogleSignIn()) await mod.GoogleSignin.signOut();
}
