import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useAppTheme } from '@/context/theme-context';
import { AuthBrand, AuthHeading, AuthPage } from '@/components/auth/auth-ui';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';

export default function ChooseAccountRoleScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  return (
    <AuthPage>
      <AuthBrand showBack />
      <AuthHeading
        title="Choose your account"
        subtitle="Select how you work with this gym. You can only access the areas assigned to your role."
      />
      <RoleCard
        icon="home"
        title="Gym Owner"
        description="Create your gym account, manage branches, and approve manager access."
        onPress={() => router.push('/(auth)/register-owner')}
      />
      <RoleCard
        icon="user"
        title="Gym Manager"
        description="Request access to an existing gym branch. The owner must approve your request."
        onPress={() => router.push('/(auth)/register-manager')}
      />
    </AuthPage>
  );
}

function RoleCard({
  icon,
  title,
  description,
  onPress,
}: {
  icon: AppIconName;
  title: string;
  description: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardMark}>
          <AppIcon name={icon} size={20} color={colors.primary} />
        </View>
        <AppIcon name="chevron-right" size={18} color={colors.muted} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardDescription}>{description}</Text>
    </Pressable>
  );
}

const styles = createThemedStyles({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  cardMark: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 5,
  },
  cardDescription: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  pressed: {
    opacity: 0.78,
  },
});
