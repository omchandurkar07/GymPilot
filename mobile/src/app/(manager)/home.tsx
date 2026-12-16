import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthButton, AuthError } from '@/components/auth/auth-ui';
import { AppIcon } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useSession } from '@/context/session-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { getAssignedBranch, type AssignedBranch } from '@/services/auth-api';

export default function ManagerHomeScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken, signOut } = useSession();
  const [branch, setBranch] = useState<AssignedBranch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;

    getAssignedBranch(accessToken)
      .then((assignedBranch) => {
        if (active) setBranch(assignedBranch);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load your branch.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  async function handleSignOut() {
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Unable to end this session.');
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · MANAGER</Text>
        </View>
        <Text style={styles.title}>Your assigned branch</Text>
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <AuthError message={error} />
            {branch && (
              <View style={styles.branchCard}>
                <View style={styles.branchHeader}>
                  <View style={styles.branchIcon}>
                    <AppIcon name="home" size={18} color={colors.primary} />
                  </View>
                  <Text style={styles.branchName}>{branch.name}</Text>
                </View>
                <Text style={styles.address}>
                  {branch.address.line1}, {branch.address.city}, {branch.address.state}{' '}
                  {branch.address.postalCode}
                </Text>
                <Text style={styles.notice}>
                  Your account is restricted to this branch. Gym operations will appear here as they are connected.
                </Text>
              </View>
            )}
          </>
        )}
        {branch && (
          <View style={styles.operations}>
            <Text style={styles.operationsTitle}>Branch operations</Text>
            <AuthButton
              label="Member attendance"
              onPress={() => router.push('/(app)/attendance')}
            />
            <AuthButton
              label="Trainer team"
              onPress={() => router.push('/(app)/trainers')}
              secondary
            />
            <AuthButton
              label="Expenses"
              onPress={() => router.push('/(app)/expenses')}
              secondary
            />
            <AuthButton
              label="WhatsApp reminders"
              onPress={() => router.push('/(app)/whatsapp')}
              secondary
            />
          </View>
        )}
        <AuthButton label="Sign out" onPress={handleSignOut} secondary />
      </View>
    </SafeAreaView>
  );
}

const styles = createThemedStyles({
  container: {
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  content: {
    alignSelf: 'center',
    gap: 16,
    maxWidth: 480,
    width: '100%',
  },
  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: '700',
  },
  branchCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 18,
  },
  branchHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  branchIcon: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  branchName: {
    color: colors.text,
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  address: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  notice: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    paddingTop: 10,
  },
  operations: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  operationsTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
});
