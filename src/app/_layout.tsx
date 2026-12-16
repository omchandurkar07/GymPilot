import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/context/session-context';
import { AppThemeProvider, useAppTheme } from '@/context/theme-context';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <ThemedNavigation />
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

function ThemedNavigation() {
  const { theme } = useAppTheme();
  return (
    <ThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
      <SessionProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(app)" />
          <Stack.Screen name="profile-account" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="profile-gym" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="complete-profile" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="profile-support" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(manager)" />
          <Stack.Screen name="manager-access" />
        </Stack>
      </SessionProvider>
    </ThemeProvider>
  );
}
