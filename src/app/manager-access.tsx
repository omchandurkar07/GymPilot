import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthButton, AuthError } from '@/components/auth/auth-ui';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useSession } from '@/context/session-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';

export default function ManagerAccessScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { status, user, refreshCurrentUser, signOut } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (status !== 'signedIn' || !user) return <Redirect href="/" />;
  if (user.role === 'owner') return <Redirect href="/(app)/home" />;
  if (user.status === 'active') return <Redirect href="/(manager)/home" />;

  async function checkStatus() {
    setChecking(true);
    setError(null);
    try {
      await refreshCurrentUser();
    } catch (checkError) {
      setError(checkError instanceof Error ? checkError.message : 'Unable to check your request.');
    } finally {
      setChecking(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Unable to end this session.');
    } finally {
      setSigningOut(false);
    }
  }

  const rejected = user.status === 'rejected';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={[styles.statusMark, rejected && styles.rejectedMark]}>
          <Text style={[styles.statusMarkText, rejected && styles.rejectedText]}>
            {rejected ? '!' : '...'}
          </Text>
        </View>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · MANAGER ACCESS</Text>
        </View>
        <Text style={styles.title}>{rejected ? 'Request not approved' : 'Approval pending'}</Text>
        <Text style={styles.body}>
          {rejected
            ? 'The gym owner did not approve this access request. You cannot view gym or branch data.'
            : 'Your account is ready, but gym and branch data stay locked until the owner approves your request.'}
        </Text>
        <AuthError message={error} />
        {!rejected && (
          <AuthButton
            label="Check approval status"
            loading={checking}
            loadingLabel="Checking..."
            onPress={checkStatus}
          />
        )}
        {rejected && (
          <Text style={styles.rejectedHint}>Contact the gym owner if you believe this was a mistake.</Text>
        )}
        <AuthButton
          label="Sign out"
          loading={signingOut}
          loadingLabel="Signing out..."
          onPress={handleSignOut}
          secondary
        />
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
    maxWidth: 440,
    width: '100%',
  },
  statusMark: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 18,
    height: 58,
    justifyContent: 'center',
    width: 58,
  },
  rejectedMark: {
    backgroundColor: colors.warningSoft,
  },
  statusMarkText: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: '800',
  },
  rejectedText: {
    color: colors.warning,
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
  body: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  rejectedHint: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
});
