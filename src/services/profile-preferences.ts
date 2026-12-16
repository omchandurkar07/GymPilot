import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type ProfileTheme = 'light' | 'dark';
export type ProfileLanguage = 'English' | 'Hindi' | 'Marathi';

const THEME_KEY = 'gympilot.profileTheme';
const LANGUAGE_KEY = 'gympilot.profileLanguage';
let webTheme: ProfileTheme = 'light';
let webLanguage: ProfileLanguage = 'English';

export async function getProfilePreferences(): Promise<{
  theme: ProfileTheme;
  language: ProfileLanguage;
}> {
  if (Platform.OS === 'web') {
    return { theme: webTheme, language: webLanguage };
  }
  const [theme, language] = await Promise.all([
    SecureStore.getItemAsync(THEME_KEY),
    SecureStore.getItemAsync(LANGUAGE_KEY),
  ]);
  return {
    theme: theme === 'dark' ? 'dark' : 'light',
    language:
      language === 'Hindi' || language === 'Marathi' ? language : 'English',
  };
}

export async function saveProfileTheme(theme: ProfileTheme) {
  if (Platform.OS === 'web') {
    webTheme = theme;
    return;
  }
  await SecureStore.setItemAsync(THEME_KEY, theme);
}

export async function saveProfileLanguage(language: ProfileLanguage) {
  if (Platform.OS === 'web') {
    webLanguage = language;
    return;
  }
  await SecureStore.setItemAsync(LANGUAGE_KEY, language);
}
