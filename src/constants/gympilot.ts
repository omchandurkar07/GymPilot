import { StyleSheet } from 'react-native';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';

export const GymPilotColors = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  primary: '#2563EB',
  primarySoft: '#EFF4FF',
  text: '#1F2937',
  muted: '#6B7280',
  border: '#E5E7EB',
  success: '#15803D',
  successSoft: '#F0FDF4',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
} as const;

export const DarkGymPilotColors = {
  background: '#0F172A',
  surface: '#1E293B',
  primary: '#60A5FA',
  primarySoft: '#172554',
  text: '#F8FAFC',
  muted: '#94A3B8',
  border: '#334155',
  success: '#4ADE80',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#451A03',
} as const;

export type GymPilotTheme = 'light' | 'dark';

let activeTheme: GymPilotTheme = 'light';

export function setActiveGymPilotTheme(theme: GymPilotTheme) {
  activeTheme = theme;
}

type NamedStyles<T> = {
  [P in keyof T]: ViewStyle | TextStyle | ImageStyle;
};

export function getGymPilotColors(theme: GymPilotTheme = activeTheme) {
  return theme === 'dark' ? DarkGymPilotColors : GymPilotColors;
}

const colorAliases: Record<string, keyof typeof GymPilotColors> = {
  '#F6F7F9': 'background',
  '#FFFFFF': 'surface',
  '#2563EB': 'primary',
  '#EFF4FF': 'primarySoft',
  '#1F2937': 'text',
  '#6B7280': 'muted',
  '#E5E7EB': 'border',
  '#15803D': 'success',
  '#F0FDF4': 'successSoft',
  '#B45309': 'warning',
  '#FFFBEB': 'warningSoft',
  '#EEF0F4': 'border',
  '#F3F4F6': 'background',
  '#DDE7FF': 'primarySoft',
};

function themeValue(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const key = colorAliases[value];
  return key ? getGymPilotColors()[key] : value;
}

function themeStyle(style: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(style).map(([key, value]) => [key, themeValue(value)]),
  );
}

export function createThemedStyles<
  T extends NamedStyles<T> | NamedStyles<any>,
>(
  styles: T & NamedStyles<any>,
): T {
  const createdStyles = StyleSheet.create(styles);
  return new Proxy(createdStyles, {
    get(target, property, receiver) {
      const style = Reflect.get(target, property, receiver);
      return typeof style === 'object' && style !== null
        ? themeStyle(style as Record<string, unknown>)
        : style;
    },
  }) as T;
}

export function formatRupees(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}
