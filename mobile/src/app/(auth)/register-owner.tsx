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
import { useSession } from '@/context/session-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import type { OwnerRegistration } from '@/services/auth-api';

const initialForm: OwnerRegistration = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
};

export default function OwnerRegistrationScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { registerOwner } = useSession();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');

  function updateField(
    field: 'fullName' | 'email' | 'phone' | 'password',
    value: string,
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    setError(null);
    if (
      !form.fullName.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.password
    ) {
      setError('Complete all required fields before creating your account.');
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
      await registerOwner({
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to create your account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPage>
      <AuthBrand showBack />
      <AuthHeading
        title="Create your owner account"
        subtitle="Start with the basics. You can add your gym details after signing in."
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
      <AuthButton
        label="Create account"
        loading={loading}
        loadingLabel="Creating account..."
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
    marginTop: -8,
    marginBottom: 14,
  },
});
