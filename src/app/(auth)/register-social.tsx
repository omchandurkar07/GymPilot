import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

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

type SocialRole = 'owner' | 'manager';
type OwnerAddress = NonNullable<OwnerRegistration['address']>;

const emptyAddress: OwnerAddress = {
  line1: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'IN',
};

export default function SocialRegistrationScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const {
    pendingSocialRegistration,
    completeSocialRegistration,
    clearPendingSocialRegistration,
  } = useSession();
  const [role, setRole] = useState<SocialRole | null>(null);
  const [fullName, setFullName] = useState(pendingSocialRegistration?.fullName ?? '');
  const [email, setEmail] = useState(pendingSocialRegistration?.email ?? '');
  const [phone, setPhone] = useState('');
  const [gymName, setGymName] = useState('');
  const [requestedBranch, setRequestedBranch] = useState('');
  const [address, setAddress] = useState(emptyAddress);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function updateAddress(field: keyof OwnerAddress, value: string) {
    setAddress((current) => ({ ...current, [field]: value }));
  }

  async function submit() {
    setError(null);
    if (!pendingSocialRegistration) {
      setError('Your social sign-in has expired. Start again from the sign-in screen.');
      return;
    }
    if (!role) {
      setError('Choose whether you are registering as a gym owner or manager.');
      return;
    }
    if (!fullName.trim() || !email.trim() || !phone.trim() || !gymName.trim()) {
      setError('Complete all required profile and gym fields.');
      return;
    }

    const normalizedPhone = normalizePhone(phone);
    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setError('Enter a valid phone number with country code, such as +919876543210.');
      return;
    }

    if (role === 'owner') {
      if (
        !address.line1.trim() ||
        !address.city.trim() ||
        !address.state.trim() ||
        !address.postalCode.trim()
      ) {
        setError('Complete the gym address before continuing.');
        return;
      }
    } else if (!requestedBranch.trim()) {
      setError('Enter the exact branch name you are requesting access to.');
      return;
    }

    setLoading(true);
    try {
      if (role === 'owner') {
        await completeSocialRegistration({
          role,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: normalizedPhone,
          gymName: gymName.trim(),
          address: {
            ...address,
            line1: address.line1.trim(),
            city: address.city.trim(),
            state: address.state.trim(),
            postalCode: address.postalCode.trim(),
          },
        });
      } else {
        await completeSocialRegistration({
          role,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: normalizedPhone,
          gymName: gymName.trim(),
          requestedBranch: requestedBranch.trim(),
        });
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to finish registration.');
    } finally {
      setLoading(false);
    }
  }

  function cancel() {
    clearPendingSocialRegistration();
    router.replace('/(auth)/login');
  }

  return (
    <AuthPage>
      <AuthBrand onBack={cancel} />
      <AuthHeading
        title="Finish your GymPilot account"
        subtitle={
          pendingSocialRegistration
            ? `Signed in with ${providerLabel(pendingSocialRegistration.provider)}. Choose your role and complete your profile.`
            : 'Your social sign-in has expired. Return to sign in and try again.'
        }
      />
      <AuthError message={error} />
      <View style={styles.roles}>
        <RoleChoice
          selected={role === 'owner'}
          title="Gym Owner"
          description="Create your gym and manage branches."
          onPress={() => setRole('owner')}
        />
        <RoleChoice
          selected={role === 'manager'}
          title="Gym Manager"
          description="Request access to an existing branch."
          onPress={() => setRole('manager')}
        />
      </View>
      {role && (
        <>
          <AuthField
            autoCapitalize="words"
            autoComplete="name"
            label="Full name"
            onChangeText={setFullName}
            placeholder="Your name"
            value={fullName}
          />
          <AuthField
            autoComplete="email"
            keyboardType="email-address"
            label="Email"
            onChangeText={setEmail}
            placeholder="you@example.com"
            value={email}
            editable={!pendingSocialRegistration?.emailVerified}
          />
          <AuthField
            autoComplete="tel"
            keyboardType="phone-pad"
            label="Phone number (10 digits for India or include country code)"
            onChangeText={setPhone}
            placeholder="9876543210"
            value={phone}
          />
          <AuthField
            autoCapitalize="words"
            label="Gym business name"
            onChangeText={setGymName}
            placeholder={role === 'owner' ? 'Your gym' : 'Exact registered gym name'}
            value={gymName}
          />
          {role === 'owner' ? (
            <>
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
                label="Postal code"
                onChangeText={(value) => updateAddress('postalCode', value)}
                placeholder="Postal code"
                value={address.postalCode}
              />
            </>
          ) : (
            <AuthField
              autoCapitalize="words"
              label="Requested branch"
              onChangeText={setRequestedBranch}
              placeholder="Exact active branch name"
              value={requestedBranch}
            />
          )}
          {role === 'manager' && (
            <Text style={styles.note}>
              Manager accounts remain restricted until the gym owner approves your branch request.
            </Text>
          )}
          <AuthButton
            label={role === 'owner' ? 'Create owner account' : 'Request manager access'}
            loading={loading}
            loadingLabel="Completing registration..."
            onPress={submit}
          />
        </>
      )}
      <AuthLink label="Use another sign-in method" onPress={cancel} />
    </AuthPage>
  );
}

function RoleChoice({
  title,
  description,
  selected,
  onPress,
}: {
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.roleChoice, selected && styles.selectedRoleChoice]}>
      <Text style={styles.roleTitle}>{title}</Text>
      <Text style={styles.roleDescription}>{description}</Text>
    </Pressable>
  );
}

function normalizePhone(value: string) {
  const cleaned = value.replace(/[\s()-]/g, '');
  return /^\d{10}$/.test(cleaned) ? `+91${cleaned}` : cleaned;
}

function providerLabel(provider: 'google' | 'facebook' | 'x') {
  return provider === 'x' ? 'X' : provider === 'google' ? 'Google' : 'Facebook';
}

const styles = createThemedStyles({
  roles: {
    gap: 10,
    marginBottom: 18,
  },
  roleChoice: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  selectedRoleChoice: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  roleTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  roleDescription: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  note: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
});
