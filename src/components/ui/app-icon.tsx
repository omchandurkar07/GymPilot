import { Image, type ImageSource, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

export type AppIconName =
  | 'chevron-left'
  | 'chevron-right'
  | 'eye'
  | 'eye-off'
  | 'home'
  | 'building'
  | 'lock'
  | 'mail'
  | 'search'
  | 'user'
  | 'google'
  | 'google-color'
  | 'facebook'
  | 'x';

const ICON_SOURCES: Record<AppIconName, ImageSource> = {
  'chevron-left': require('@/assets/svg/chevron-left.svg'),
  'chevron-right': require('@/assets/svg/chevron-right.svg'),
  eye: require('@/assets/svg/eye.svg'),
  'eye-off': require('@/assets/svg/eye-off.svg'),
  home: require('@/assets/svg/home.svg'),
  building: require('@/assets/svg/building.svg'),
  lock: require('@/assets/svg/lock.svg'),
  mail: require('@/assets/svg/mail.svg'),
  search: require('@/assets/svg/search.svg'),
  user: require('@/assets/svg/user.svg'),
  google: require('@/assets/svg/google.svg'),
  'google-color': require('@/assets/svg/google-color.svg'),
  facebook: require('@/assets/svg/facebook.svg'),
  x: require('@/assets/svg/x.svg'),
};

/** Renders a bundled SVG asset icon consistently across iOS, Android, and Web. */
export function AppIcon({
  name,
  size = 20,
  color,
  style,
  accessibilityLabel,
}: {
  name: AppIconName;
  size?: number;
  color?: string | null;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}) {
  const resolvedTint = color === undefined ? (name === 'google-color' ? undefined : '#343C54') : (color ?? undefined);

  return (
    <Image
      accessibilityLabel={accessibilityLabel}
      contentFit="contain"
      source={ICON_SOURCES[name]}
      style={[{ width: size, height: size }, style]}
      tintColor={resolvedTint}
    />
  );
}
