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
import { getAccountProfile } from '@/services/auth-api';

export default function ProfileAccountScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken, status, updateAccountProfile, user } = useSession();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    getAccountProfile(accessToken)
      .then((profile) => {
        if (!active) return;
        setFullName(profile.user.fullName);
        setPhone(profile.user.phone);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load your profile.');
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

  async function save() {
    setError(null);
    const normalizedPhone = phone.replace(/[\s()-]/g, '');
    if (fullName.trim().length < 2 || !/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setError('Enter a valid name and phone number with country code.');
      return;
    }
    setSaving(true);
    try {
      await updateAccountProfile({
        fullName: fullName.trim(),
        phone: normalizedPhone,
      });
      router.back();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to update your profile.');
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
            <Text style={styles.title}>Manage profile</Text>
            <Text style={styles.subtitle}>Update your personal account details.</Text>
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
                autoComplete="name"
                label="Full name"
                onChangeText={setFullName}
                placeholder="Your name"
                value={fullName}
              />
              <AuthField
                autoComplete="tel"
                keyboardType="phone-pad"
                label="Mobile number"
                onChangeText={setPhone}
                placeholder="+919876543210"
                value={phone}
              />
              <AuthButton
                label="Save profile"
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
});
