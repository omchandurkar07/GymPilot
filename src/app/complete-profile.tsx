import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { useAppTheme } from '@/context/theme-context';
import {
  AuthBrand,
  AuthButton,
  AuthError,
  AuthField,
  AuthHeading,
  AuthPage,
} from '@/components/auth/auth-ui';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';

const initialAddress = {
  line1: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'IN',
};

export default function CompleteProfileScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { completeOwnerProfile, user } = useSession();
  const [gymName, setGymName] = useState('');
  const [address, setAddress] = useState(initialAddress);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user?.profileCompleted !== false) {
    return <Redirect href="/home" />;
  }

  function updateAddress(field: keyof typeof initialAddress, value: string) {
    setAddress((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    setError(null);
    if (
      gymName.trim().length < 2 ||
      address.line1.trim().length < 2 ||
      address.city.trim().length < 2 ||
      address.state.trim().length < 2 ||
      address.postalCode.trim().length < 3
    ) {
      setError('Enter your gym name and complete address.');
      return;
    }

    setLoading(true);
    try {
      await completeOwnerProfile({
        gymName: gymName.trim(),
        address: {
          ...address,
          line1: address.line1.trim(),
          city: address.city.trim(),
          state: address.state.trim(),
          postalCode: address.postalCode.trim(),
        },
      });
      router.replace('/home');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save your profile.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPage surfaceBackground>
      <AuthBrand />
      <AuthHeading
        title="Complete your gym profile"
        subtitle="Add the remaining details so your branches, members, and reports are ready."
      />
      <Text style={styles.notice}>Your account is active. These details can be added now or later.</Text>
      <AuthError message={error} />
      <AuthField
        autoCapitalize="words"
        label="Gym business name"
        onChangeText={setGymName}
        placeholder="Your gym"
        value={gymName}
      />
      <AuthField
        autoCapitalize="words"
        label="Street address"
        onChangeText={(value) => updateAddress('line1', value)}
        placeholder="Street and number"
        value={address.line1}
      />
      <AuthField
        autoCapitalize="words"
        label="City"
        onChangeText={(value) => updateAddress('city', value)}
        placeholder="City"
        value={address.city}
      />
      <AuthField
        autoCapitalize="words"
        label="State"
        onChangeText={(value) => updateAddress('state', value)}
        placeholder="State"
        value={address.state}
      />
      <AuthField
        autoCapitalize="characters"
        label="Postal code"
        onChangeText={(value) => updateAddress('postalCode', value)}
        placeholder="Postal code"
        value={address.postalCode}
      />
      <AuthButton
        label="Save gym details"
        loading={loading}
        loadingLabel="Saving details..."
        onPress={submit}
      />
    </AuthPage>
  );
}

const styles = createThemedStyles({
  notice: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    color: colors.primary,
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
