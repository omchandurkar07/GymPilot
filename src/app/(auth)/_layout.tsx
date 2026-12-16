import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAppTheme } from '@/context/theme-context';
import { useSession } from '@/context/session-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';

export default function AuthLayout() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { status, user } = useSession();

  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (status === 'signedIn' && user) {
    return (
      <Redirect
        href={
          user.role === 'owner'
            ? '/(app)/home'
            : user.status === 'active'
              ? '/(manager)/home'
              : '/manager-access'
        }
      />
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = createThemedStyles({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
