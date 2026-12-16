import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Appearance } from 'react-native';

import {
  getProfilePreferences,
  saveProfileTheme,
  type ProfileTheme,
} from '@/services/profile-preferences';
import { setActiveGymPilotTheme } from '@/constants/gympilot';

type ThemeContextValue = {
  theme: ProfileTheme;
  setTheme: (theme: ProfileTheme) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ProfileTheme>('light');

  useEffect(() => {
    let active = true;
    getProfilePreferences()
      .then((preferences) => {
        if (!active) return;
        setActiveGymPilotTheme(preferences.theme);
        setThemeState(preferences.theme);
        Appearance.setColorScheme(preferences.theme);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const setTheme = useCallback(async (nextTheme: ProfileTheme) => {
    setActiveGymPilotTheme(nextTheme);
    setThemeState(nextTheme);
    Appearance.setColorScheme(nextTheme);
    await saveProfileTheme(nextTheme);
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [setTheme, theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useAppTheme must be used within AppThemeProvider.');
  return context;
}
