import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { useAppTheme } from '@/context/theme-context';
import {
  AuthBrand,
  AuthButton,
  AuthError,
  AuthField,
  AuthHeading,
  AuthLink,
  AuthPage,
} from '@/components/auth/auth-ui';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import type { ManagerRegistration } from '@/services/auth-api';

const initialForm: ManagerRegistration = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  gymName: '',
  requestedBranch: '',
};

export default function ManagerRegistrationScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { registerManager } = useSession();
  const [form, setForm] = useState(initialForm);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function updateField(field: keyof ManagerRegistration, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    setError(null);
    if (
      !form.fullName.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.password ||
      !form.gymName.trim() ||
      !form.requestedBranch.trim()
    ) {
      setError('Complete all required fields before requesting access.');
      return;
    }

    const phone = normalizePhone(form.phone);
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      setError('Enter a valid phone number with country code, such as +919876543210.');
      return;
    }
    if (
      form.password.length < 8 ||
      !/[a-z]/.test(form.password) ||
      !/[A-Z]/.test(form.password) ||
      !/\d/.test(form.password)
    ) {
      setError('Use at least 8 characters with uppercase, lowercase, and a number.');
      return;
    }
    if (form.password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await registerManager({
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone,
        gymName: form.gymName.trim(),
        requestedBranch: form.requestedBranch.trim(),
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to request manager access.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPage>
      <AuthBrand showBack />
      <AuthHeading
        title="Request manager access"
        subtitle="Your account stays restricted until the gym owner approves your branch request."
      />
      <AuthError message={error} />
      <AuthField
        autoCapitalize="words"
        autoComplete="name"
        label="Full name"
        onChangeText={(value) => updateField('fullName', value)}
        placeholder="Your name"
        value={form.fullName}
      />
      <AuthField
        autoComplete="email"
        keyboardType="email-address"
        label="Email"
        onChangeText={(value) => updateField('email', value)}
        placeholder="you@example.com"
        value={form.email}
      />
      <AuthField
        autoComplete="tel"
        keyboardType="phone-pad"
        label="Phone number (10 digits for India or include country code)"
        onChangeText={(value) => updateField('phone', value)}
        placeholder="9876543210"
        value={form.phone}
      />
      <AuthField
        autoComplete="new-password"
        label="Password"
        onChangeText={(value) => updateField('password', value)}
        placeholder="At least 8 characters"
        secureTextEntry
        value={form.password}
      />
      <Text style={styles.hint}>Use at least 8 characters with uppercase, lowercase, and a number.</Text>
      <AuthField
        autoComplete="new-password"
        label="Confirm password"
        onChangeText={setConfirmPassword}
        placeholder="Enter your password again"
        secureTextEntry
        value={confirmPassword}
      />
      <AuthField
        autoCapitalize="words"
        label="Gym business name"
        onChangeText={(value) => updateField('gymName', value)}
        placeholder="Exact registered gym name"
        value={form.gymName}
      />
      <AuthField
        autoCapitalize="words"
        label="Requested branch"
        onChangeText={(value) => updateField('requestedBranch', value)}
        placeholder="Exact active branch name"
        value={form.requestedBranch}
      />
      <AuthButton
        label="Request access"
        loading={loading}
        loadingLabel="Submitting request..."
        onPress={submit}
      />
      <AuthLink label="Already have an account? Sign in" onPress={() => router.push('/(auth)/login')} />
    </AuthPage>
  );
}

function normalizePhone(value: string) {
  const cleaned = value.replace(/[\s()-]/g, '');
  return /^\d{10}$/.test(cleaned) ? `+91${cleaned}` : cleaned;
}

const styles = createThemedStyles({
  hint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 14,
    marginTop: -8,
  },
});
