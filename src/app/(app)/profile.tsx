import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthError } from '@/components/auth/auth-ui';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import { useAppTheme } from '@/context/theme-context';
import {
  getAccountProfile,
  type AccountProfile,
} from '@/services/auth-api';
import {
  getProfilePreferences,
  saveProfileLanguage,
  type ProfileLanguage,
  type ProfileTheme,
} from '@/services/profile-preferences';

export default function ProfileScreen() {
  const {
    accessToken,
    signOut,
    updateAccountProfile,
    user,
  } = useSession();
  const { theme, setTheme } = useAppTheme();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [language, setLanguage] = useState<ProfileLanguage>('English');
  const [loading, setLoading] = useState(true);
  const [updatingPhoto, setUpdatingPhoto] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;

    getAccountProfile(accessToken)
      .then((result) => {
        if (!active) return;
        setProfile(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load your profile.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    getProfilePreferences()
      .then((preferences) => {
        if (active) {
          setLanguage(preferences.language);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [accessToken]);

  async function refreshProfile() {
    if (!accessToken) return;
    const refreshed = await getAccountProfile(accessToken);
    setProfile(refreshed);
  }

  async function chooseProfilePhoto() {
    setError(null);
    setMessage(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Allow photo library access to add a profile photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      base64: true,
      quality: 0.5,
      exif: false,
    });
    if (result.canceled || !result.assets[0]?.base64) return;

    const avatarDataUrl = `data:image/jpeg;base64,${result.assets[0].base64}`;
    if (avatarDataUrl.length > 180_000) {
      setError('Choose a smaller photo so it can be uploaded.');
      return;
    }

    setUpdatingPhoto(true);
    try {
      await updateAccountProfile({ avatarDataUrl });
      await refreshProfile();
      setMessage('Profile photo updated.');
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Unable to update the photo.');
    } finally {
      setUpdatingPhoto(false);
    }
  }

  async function removeProfilePhoto() {
    setUpdatingPhoto(true);
    setError(null);
    try {
      await updateAccountProfile({ avatarDataUrl: null });
      await refreshProfile();
      setMessage('Profile photo removed.');
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Unable to remove the photo.');
    } finally {
      setUpdatingPhoto(false);
    }
  }

  async function changeTheme(nextTheme: ProfileTheme) {
    try {
      await setTheme(nextTheme);
    } catch {
      setError('Unable to save the theme preference.');
    }
  }

  async function changeLanguage(nextLanguage: ProfileLanguage) {
    setLanguage(nextLanguage);
    try {
      await saveProfileLanguage(nextLanguage);
    } catch {
      setError('Unable to save the language preference.');
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : 'Unable to sign out.');
    } finally {
      setSigningOut(false);
    }
  }

  const account = profile?.user ?? user;

  return (
    <SafeAreaView
      style={[styles.safeArea, theme === 'dark' && styles.darkSafeArea]}
      edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerBrand}>
            <BrandLogo variant="mark" size={28} />
            <Text style={styles.headerTitle}>Profile</Text>
          </View>
          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>OWNER</Text>
          </View>
        </View>

        <AuthError message={error} />
        {message ? <Text style={styles.successMessage}>{message}</Text> : null}

        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <View style={styles.profileHero}>
              <Pressable
                accessibilityLabel="Change profile photo"
                accessibilityRole="button"
                disabled={updatingPhoto}
                onPress={chooseProfilePhoto}
                style={styles.avatar}>
                {account?.avatarDataUrl ? (
                  <Image
                    accessibilityLabel="Profile photo"
                    contentFit="cover"
                    source={{ uri: account.avatarDataUrl }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.avatarText}>
                    {(account?.fullName ?? 'Owner')
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')
                      .toUpperCase()}
                  </Text>
                )}
                <View style={styles.cameraBadge}>
                  <AppIcon name="home" size={12} color={colors.surface} />
                </View>
              </Pressable>
              <View style={styles.heroCopy}>
                <Text style={styles.ownerName}>{account?.fullName ?? 'Gym owner'}</Text>
                <Text style={styles.ownerEmail}>{account?.email ?? ''}</Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={updatingPhoto}
                  onPress={chooseProfilePhoto}
                  style={styles.photoAction}>
                  <Text style={styles.photoActionText}>
                    {updatingPhoto
                      ? 'Updating...'
                      : account?.avatarDataUrl
                        ? 'Change photo'
                        : 'Add photo'}
                  </Text>
                </Pressable>
                {account?.avatarDataUrl && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={updatingPhoto}
                    onPress={removeProfilePhoto}
                    style={styles.removePhotoAction}>
                    <Text style={styles.removePhotoText}>Remove photo</Text>
                  </Pressable>
                )}
              </View>
            </View>

            <SettingsSection title="Account">
              <SettingsRow
                icon="user"
                label="Manage profile"
                value="Edit"
                onPress={() => router.push('/profile-account')}
              />
              <SettingsRow
                icon="home"
                label="Gym details"
                value={profile?.gym?.name ?? 'Add details'}
                onPress={() => router.push('/profile-gym')}
              />
              <SettingsRow
                icon="lock"
                label="Account status"
                value={account?.status === 'active' ? 'Active' : account?.status ?? '—'}
              />
            </SettingsSection>

            <SettingsSection title="Preferences">
              <SettingsRow
                icon="home"
                label="Theme"
                value={theme === 'light' ? 'Light' : 'Dark'}
                onPress={() => changeTheme(theme === 'light' ? 'dark' : 'light')}
              />
              <ChoiceRow>
                {(['light', 'dark'] as ProfileTheme[]).map((option) => (
                  <ChoiceChip
                    key={option}
                    label={option === 'light' ? 'Light' : 'Dark'}
                    selected={theme === option}
                    onPress={() => changeTheme(option)}
                  />
                ))}
              </ChoiceRow>
              <SettingsRow
                icon="search"
                label="Language"
                value={language}
                onPress={() =>
                  changeLanguage(
                    language === 'English'
                      ? 'Hindi'
                      : language === 'Hindi'
                        ? 'Marathi'
                        : 'English',
                  )
                }
              />
              <ChoiceRow>
                {(['English', 'Hindi', 'Marathi'] as ProfileLanguage[]).map((option) => (
                  <ChoiceChip
                    key={option}
                    label={option}
                    selected={language === option}
                    onPress={() => changeLanguage(option)}
                  />
                ))}
              </ChoiceRow>
            </SettingsSection>

            <SettingsSection title="Gym profile">
              <SettingsRow
                icon="home"
                label="Gym name"
                value={profile?.gym?.name ?? 'Not added'}
              />
              <SettingsRow
                icon="search"
                label="Gym code"
                value={profile?.gym?.gymCode ?? '—'}
              />
              <SettingsRow
                icon="home"
                label="Address"
                value={
                  profile?.gym
                    ? `${profile.gym.address.line1}, ${profile.gym.address.city}, ${profile.gym.address.state} ${profile.gym.address.postalCode}`
                    : 'Not added'
                }
              />
              <SettingsRow
                icon="lock"
                label="Gym status"
                value={profile?.gym?.status === 'active' ? 'Active' : profile?.gym?.status ?? '—'}
              />
            </SettingsSection>

            <SettingsSection title="Support">
              <SettingsRow
                icon="lock"
                label="Help and support"
                value="Open"
                onPress={() => router.push('/profile-support')}
              />
              <SettingsRow
                icon="lock"
                label="Sign out"
                value={signingOut ? 'Signing out...' : 'Exit'}
                onPress={handleSignOut}
                destructive
              />
            </SettingsSection>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  onPress,
  destructive = false,
}: {
  icon: AppIconName;
  label: string;
  value: string;
  onPress?: () => void;
  destructive?: boolean;
}) {
  const content = (
    <>
      <View style={styles.detailIcon}>
        <AppIcon name={icon} size={17} color={colors.primary} />
      </View>
      <View style={styles.detailCopy}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={[styles.detailValue, destructive && styles.destructiveText]}>{value}</Text>
      </View>
      {onPress && <AppIcon name="chevron-right" size={16} color={colors.muted} />}
    </>
  );

  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.detailRow}>
      {content}
    </Pressable>
  ) : (
    <View style={styles.detailRow}>{content}</View>
  );
}

function ChoiceRow({ children }: { children: ReactNode }) {
  return <View style={styles.choiceRow}>{children}</View>;
}

function ChoiceChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choiceChip, selected && styles.choiceChipSelected]}>
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = createThemedStyles({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  darkSafeArea: { backgroundColor: '#111827' },
  content: {
    alignSelf: 'center',
    gap: 14,
    maxWidth: 720,
    paddingBottom: 36,
    paddingHorizontal: 20,
    paddingTop: 24,
    width: '100%',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  headerBrand: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  headerTitle: { color: colors.text, fontSize: 22, fontWeight: '700' },
  headerBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  headerBadgeText: { color: colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  successMessage: {
    backgroundColor: colors.successSoft,
    borderRadius: 12,
    color: colors.success,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  profileHero: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    flexDirection: 'row',
    gap: 14,
    padding: 18,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 18,
    height: 58,
    justifyContent: 'center',
    overflow: 'visible',
    width: 58,
  },
  avatarImage: { borderRadius: 18, height: 58, width: 58 },
  cameraBadge: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.surface,
    borderRadius: 10,
    borderWidth: 2,
    bottom: -4,
    height: 22,
    justifyContent: 'center',
    position: 'absolute',
    right: -4,
    width: 22,
  },
  avatarText: { color: colors.primary, fontSize: 18, fontWeight: '800' },
  heroCopy: { flex: 1, gap: 3 },
  ownerName: { color: colors.text, fontSize: 18, fontWeight: '700' },
  ownerEmail: { color: colors.muted, fontSize: 12 },
  photoAction: { alignSelf: 'flex-start', marginTop: 4 },
  photoActionText: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  removePhotoAction: { alignSelf: 'flex-start', marginTop: 2 },
  removePhotoText: { color: colors.warning, fontSize: 10, fontWeight: '600' },
  section: { gap: 10 },
  sectionTitle: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    paddingHorizontal: 14,
  },
  detailRow: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 11,
    minHeight: 58,
    paddingVertical: 10,
  },
  detailIcon: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  detailCopy: { flex: 1, gap: 3 },
  detailLabel: { color: colors.text, fontSize: 13, fontWeight: '600' },
  detailValue: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  destructiveText: { color: colors.warning },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 12,
  },
  choiceChip: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  choiceChipSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  choiceText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  choiceTextSelected: { color: colors.primary },
});
