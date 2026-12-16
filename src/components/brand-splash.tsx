import { useCallback, useRef } from 'react';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';

import { useAppTheme } from '@/context/theme-context';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';

export function BrandSplash() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const nativeSplashHidden = useRef(false);
  const hideNativeSplash = useCallback(() => {
    if (nativeSplashHidden.current) return;
    nativeSplashHidden.current = true;
    void SplashScreen.hideAsync().catch((error: unknown) => {
      console.error('Unable to hide the native splash screen.', error);
    });
  }, []);

  return (
    <View onLayout={hideNativeSplash} style={styles.container}>
      <Animated.View entering={ZoomIn.duration(500)} style={styles.logoWrap}>
        <BrandLogo variant="full" size={184} />
      </Animated.View>
      <Animated.Text entering={FadeInUp.delay(220).duration(350)} style={styles.tagline}>
        Your gym. In sync.
      </Animated.Text>
      <Animated.View entering={FadeInUp.delay(360).duration(300)} style={styles.loadingTrack}>
        <View style={styles.loadingFill} />
      </Animated.View>
    </View>
  );
}

const styles = createThemedStyles({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagline: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 12,
  },
  loadingTrack: {
    width: 64,
    height: 4,
    borderRadius: 4,
    backgroundColor: colors.border,
    marginTop: 34,
    overflow: 'hidden',
  },
  loadingFill: {
    width: '70%',
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
});
