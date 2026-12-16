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
import { requestPasswordReset, resetPassword } from '@/services/auth-api';

export default function ForgotPasswordScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requested, setRequested] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    setError(null);
    setMessage(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter the email address you used for your account.');
      return;
    }

    setLoading(true);
    try {
      await requestPasswordReset(normalizedEmail);
      setRequested(true);
      setMessage('If an active account matches this email, a reset code will be sent.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to request a reset code.');
    } finally {
      setLoading(false);
    }
  }

  async function updatePassword() {
    setError(null);
    setMessage(null);
    if (token.trim().length < 32) {
      setError('Enter the reset code from the email.');
      return;
    }
    if (
      password.length < 8 ||
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError('Use at least 8 characters with uppercase, lowercase, and a number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email.trim().toLowerCase(), token.trim(), password);
      setMessage('Password updated. Sign in with your new password.');
      setRequested(false);
      setToken('');
      setPassword('');
      setConfirmPassword('');
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Unable to reset your password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPage>
      <AuthBrand showBack />
      <AuthHeading
        title="Reset your password"
        subtitle="We’ll send a one-time reset code to your account email."
      />
      {message && <Text style={styles.successMessage}>{message}</Text>}
      <AuthError message={error} />
      <AuthField
        autoComplete="email"
        keyboardType="email-address"
        label="Email"
        onChangeText={setEmail}
        placeholder="you@example.com"
        value={email}
      />
      {!requested ? (
        <AuthButton
          label="Send reset code"
          loading={loading}
          loadingLabel="Sending..."
          onPress={sendCode}
        />
      ) : (
        <>
          <AuthField
            autoCapitalize="none"
            label="Reset code"
            onChangeText={setToken}
            placeholder="Paste the code from your email"
            value={token}
          />
          <AuthField
            autoComplete="new-password"
            label="New password"
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            secureTextEntry
            value={password}
          />
          <AuthField
            autoComplete="new-password"
            label="Confirm new password"
            onChangeText={setConfirmPassword}
            placeholder="Enter your new password again"
            secureTextEntry
            value={confirmPassword}
          />
          <AuthButton
            label="Update password"
            loading={loading}
            loadingLabel="Updating..."
            onPress={updatePassword}
          />
        </>
      )}
      <AuthLink label="Back to sign in" onPress={() => router.replace('/(auth)/login')} />
    </AuthPage>
  );
}

const styles = createThemedStyles({
  successMessage: {
    backgroundColor: colors.successSoft,
    borderRadius: 10,
    color: colors.success,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
    padding: 12,
  },
});
