import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_TOKEN_KEY = 'gympilot.refreshToken';
let webRefreshToken: string | null = null;
let volatileRefreshToken: string | null = null;
let rememberSession = true;

export async function getRefreshToken() {
  if (Platform.OS === 'web') return webRefreshToken;
  if (volatileRefreshToken) return volatileRefreshToken;
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function saveRefreshToken(token: string, remember = true) {
  rememberSession = remember;
  if (Platform.OS === 'web') {
    webRefreshToken = token;
    return;
  }
  if (remember) {
    volatileRefreshToken = null;
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  } else {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    volatileRefreshToken = token;
  }
}

export function shouldRememberRefreshToken() {
  return rememberSession;
}

export async function clearRefreshToken() {
  if (Platform.OS === 'web') {
    webRefreshToken = null;
    rememberSession = true;
    return;
  }
  volatileRefreshToken = null;
  rememberSession = true;
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}
