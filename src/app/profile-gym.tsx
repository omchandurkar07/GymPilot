import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { SlideInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthButton, AuthError, AuthField } from '@/components/auth/auth-ui';
import { AppIcon } from '@/components/ui/app-icon';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import { getAccountProfile, type OwnerRegistration } from '@/services/auth-api';

type GymAddress = NonNullable<OwnerRegistration['address']>;

export default function ProfileGymScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken, status, completeOwnerProfile, user } = useSession();
  const [gymName, setGymName] = useState('');
  const [address, setAddress] = useState<GymAddress>({
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'IN',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    getAccountProfile(accessToken)
      .then((profile) => {
        if (!active) return;
        if (profile.gym) {
          setGymName(profile.gym.name);
          setAddress(profile.gym.address);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load gym details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  if (status === 'signedOut' || (status === 'signedIn' && user?.role !== 'owner')) {
    return <Redirect href="/" />;
  }

  function updateAddress(field: keyof GymAddress, value: string) {
    setAddress((current) => ({ ...current, [field]: value }));
  }

  async function save() {
    setError(null);
    if (
      gymName.trim().length < 2 ||
      address.line1.trim().length < 2 ||
      address.city.trim().length < 2 ||
      address.state.trim().length < 2 ||
      address.postalCode.trim().length < 3
    ) {
      setError('Enter the gym name and complete address.');
      return;
    }

    setSaving(true);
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
      router.back();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to update gym details.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Animated.View entering={SlideInRight.duration(280)} style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Back to profile"
            accessibilityRole="button"
            onPress={() => router.back()}
            style={styles.backButton}>
            <AppIcon name="chevron-left" size={20} color={colors.text} />
          </Pressable>
          <View>
            <Text style={styles.title}>Gym details</Text>
            <Text style={styles.subtitle}>Update your business name and address.</Text>
          </View>
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AuthError message={error} />
          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.card}>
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
              <View style={styles.fieldRow}>
                <View style={styles.fieldColumn}>
                  <AuthField
                    autoCapitalize="words"
                    label="City"
                    onChangeText={(value) => updateAddress('city', value)}
                    placeholder="City"
                    value={address.city}
                  />
                </View>
                <View style={styles.fieldColumn}>
                  <AuthField
                    autoCapitalize="words"
                    label="State"
                    onChangeText={(value) => updateAddress('state', value)}
                    placeholder="State"
                    value={address.state}
                  />
                </View>
              </View>
              <AuthField
                autoCapitalize="characters"
                label="Postal code"
                onChangeText={(value) => updateAddress('postalCode', value)}
                placeholder="Postal code"
                value={address.postalCode}
              />
              <AuthButton
                label="Save gym"
                loading={saving}
                loadingLabel="Saving..."
                onPress={save}
              />
            </View>
          )}
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = createThemedStyles({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  screen: { flex: 1 },
  header: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  title: { color: colors.text, fontSize: 19, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 12, marginTop: 2 },
  content: {
    alignSelf: 'center',
    gap: 14,
    maxWidth: 720,
    paddingHorizontal: 20,
    paddingVertical: 24,
    width: '100%',
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  fieldRow: { flexDirection: 'row', gap: 12 },
  fieldColumn: { flex: 1 },
});
