import { router } from 'expo-router';
import { Text, useWindowDimensions, View } from 'react-native';

import { useAppTheme } from '@/context/theme-context';
import {
  AuthBrand,
  AuthButton,
  AuthError,
  AuthPage,
  AuthHeading,
} from '@/components/auth/auth-ui';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useSession } from '@/context/session-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';

export default function WelcomeScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { startupError } = useSession();
  const { width } = useWindowDimensions();
  const isWide = width >= 760;

  return (
    <AuthPage wide>
      <AuthBrand />
      <View style={[styles.layout, isWide && styles.wideLayout]}>
        <View style={[styles.hero, isWide && styles.wideHero]}>
          <View style={styles.heroMark}>
            <BrandLogo variant="mark" size={58} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.kicker}>GYM MANAGEMENT, SIMPLIFIED</Text>
            <AuthHeading
              title="Run your gym with clarity."
              subtitle="Manage branches, members, memberships, and payments from one focused workspace."
            />
          </View>
          <View style={styles.featureList}>
            <FeatureItem title="One dashboard" detail="See the whole business at a glance." />
            <FeatureItem title="Daily operations" detail="Members and payments stay organized." />
            <FeatureItem title="Role-based access" detail="Owners and managers get the right tools." />
          </View>
        </View>
        <View style={[styles.actions, isWide && styles.wideActions]}>
          <View style={styles.actionCard}>
            <Text style={styles.actionTitle}>Ready to get started?</Text>
            <Text style={styles.actionSubtitle}>
              Sign in to your workspace or create a new owner account in under a minute.
            </Text>
            <AuthError message={startupError} />
            <AuthButton label="Sign in" onPress={() => router.push('/(auth)/login')} />
            <View style={styles.buttonGap} />
            <AuthButton
              label="Create account"
              onPress={() => router.push('/(auth)/register')}
              secondary
            />
            <Text style={styles.note}>Secure account access for owners and managers.</Text>
          </View>
        </View>
      </View>
    </AuthPage>
  );
}

function FeatureItem({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={styles.featureItem}>
      <View style={styles.featureDot} />
      <View style={styles.featureCopy}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDetail}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = createThemedStyles({
  layout: {
    gap: 28,
  },
  wideLayout: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 64,
  },
  hero: {
    alignItems: 'flex-start',
    gap: 22,
  },
  wideHero: {
    flex: 1,
  },
  heroMark: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    width: '100%',
  },
  kicker: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  featureList: {
    gap: 12,
    width: '100%',
  },
  featureItem: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  featureDot: {
    backgroundColor: colors.primary,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  featureCopy: {
    flex: 1,
  },
  featureTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  featureDetail: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  actions: {
    width: '100%',
  },
  wideActions: {
    flex: 0.78,
  },
  actionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  actionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  actionSubtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 20,
    marginTop: 6,
  },
  buttonGap: {
    height: 10,
  },
  note: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 18,
  },
});
