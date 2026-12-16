import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

const fullLogoSource = require('@/assets/images/logo-full.png');
const markLogoSource = require('@/assets/images/logo-mark.png');

export function BrandLogo({
  variant = 'mark',
  size,
  style,
  accessibilityLabel = 'GymPilot logo',
}: {
  variant?: 'mark' | 'full';
  size?: number;
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}) {
  const resolvedSize = size ?? (variant === 'full' ? 140 : 38);

  return (
    <Image
      accessibilityLabel={accessibilityLabel}
      contentFit="contain"
      source={variant === 'full' ? fullLogoSource : markLogoSource}
      style={[{ width: resolvedSize, height: resolvedSize }, style]}
    />
  );
}
