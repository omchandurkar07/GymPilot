import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAppTheme } from '@/context/theme-context';
import {
  AuthBackHeader,
  AuthButton,
  AuthError,
  AuthField,
  AuthHeading,
  AuthPage,
} from '@/components/auth/auth-ui';
import { SocialAuthButtons } from '@/components/auth/social-auth-buttons';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';

export default function LoginScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { signIn, startupError } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberSession, setRememberSession] = useState(true);
  const [error, setError] = useState<string | null>(startupError);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      await signIn(email.trim().toLowerCase(), password, rememberSession);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPage surfaceBackground>
      <AuthBackHeader />
      <AuthHeading
        title="Welcome back"
        subtitle="Sign in to continue to your account."
      />
      <AuthError message={error} />
      <AuthField
        autoComplete="email"
        hideLabel
        keyboardType="email-address"
        label="Email address"
        leadingIcon="mail"
        onChangeText={setEmail}
        placeholder="Email address"
        value={email}
        variant="soft"
      />
      <AuthField
        autoComplete="current-password"
        hideLabel
        label="Password"
        leadingIcon="lock"
        onChangeText={setPassword}
        placeholder="Password"
        secureTextEntry
        value={password}
        variant="soft"
      />
      <View style={styles.optionsRow}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: rememberSession }}
          onPress={() => setRememberSession((remember) => !remember)}
          style={styles.rememberOption}>
          <View style={[styles.checkbox, rememberSession && styles.checkboxSelected]}>
            {rememberSession && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.rememberLabel}>Remember me</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(auth)/forgot-password')}
          style={styles.forgotButton}>
          <Text style={styles.forgotText}>Forgot password?</Text>
        </Pressable>
      </View>
      <AuthButton
        label="Sign in"
        loading={loading}
        loadingLabel="Signing in..."
        onPress={submit}
      />
      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or continue with</Text>
        <View style={styles.dividerLine} />
      </View>
      <SocialAuthButtons onRegistrationRequired={() => router.push('/(auth)/register-social')} />
      <View style={styles.footer}>
        <Text style={styles.footerPrompt}>Don&apos;t have an account?</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(auth)/register')}
          style={styles.signUpButton}>
          <Text style={styles.signUpText}>Sign up</Text>
        </Pressable>
      </View>
    </AuthPage>
  );
}

const styles = createThemedStyles({
  optionsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  rememberOption: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    minHeight: 40,
  },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 5,
    borderWidth: 1.5,
    height: 18,
    justifyContent: 'center',
    width: 18,
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkmark: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 15,
  },
  rememberLabel: {
    color: colors.muted,
    fontSize: 13,
  },
  forgotButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingLeft: 8,
  },
  forgotText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  divider: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginVertical: 24,
  },
  dividerLine: {
    backgroundColor: colors.border,
    flex: 1,
    height: 1,
  },
  dividerText: {
    color: colors.muted,
    fontSize: 12,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
    marginTop: 28,
  },
  footerPrompt: {
    color: colors.muted,
    fontSize: 13,
  },
  signUpButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  signUpText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
