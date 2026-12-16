import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthButton, AuthError, AuthField } from '@/components/auth/auth-ui';
import { AppIcon } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import { createOwnerBranch, listOwnerBranches, type BranchRegistration, type OwnerBranch } from '@/services/owner-api';

const emptyBranch: BranchRegistration = {
  name: '',
  address: {
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'IN',
  },
};

export default function BranchesScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [form, setForm] = useState(emptyBranch);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [creating, setCreating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (branch) =>
        branch.name.toLowerCase().includes(q) ||
        branch.address.city.toLowerCase().includes(q) ||
        branch.address.state.toLowerCase().includes(q) ||
        (branch.managerName ?? '').toLowerCase().includes(q),
    );
  }, [branches, searchQuery]);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;

    listOwnerBranches(accessToken)
      .then((result) => {
        if (active) setBranches(result);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load branches.');
      })
      .finally(() => {
        if (active) setLoadingBranches(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  function updateAddress(field: keyof BranchRegistration['address'], value: string) {
    setForm((current) => ({ ...current, address: { ...current.address, [field]: value } }));
  }

  async function submit() {
    setError(null);
    if (
      !form.name.trim() ||
      !form.address.line1.trim() ||
      !form.address.city.trim() ||
      !form.address.state.trim() ||
      !form.address.postalCode.trim()
    ) {
      setError('Enter the branch name and complete address.');
      return;
    }
    if (!accessToken) {
      setError('Sign in again to create a branch.');
      return;
    }

    setCreating(true);
    try {
      const branch = await createOwnerBranch(accessToken, {
        ...form,
        name: form.name.trim(),
        address: {
          ...form.address,
          line1: form.address.line1.trim(),
          city: form.address.city.trim(),
          state: form.address.state.trim(),
          postalCode: form.address.postalCode.trim(),
        },
      });
      setBranches((current) => [...current, branch].sort((a, b) => a.name.localeCompare(b.name)));
      setForm(emptyBranch);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create the branch.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · OWNER</Text>
        </View>
        <Text style={styles.title}>Your branches</Text>
        <Text style={styles.subtitle}>Create a location and assign an approved manager to it.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add a branch</Text>
          <AuthField
            autoCapitalize="words"
            label="Branch name"
            onChangeText={(name) => setForm((current) => ({ ...current, name }))}
            placeholder="GymPilot Downtown"
            value={form.name}
          />
          <AuthField
            autoCapitalize="words"
            label="Street address"
            onChangeText={(value) => updateAddress('line1', value)}
            placeholder="Street and number"
            value={form.address.line1}
          />
          <View style={styles.fieldRow}>
            <View style={styles.fieldColumn}>
              <AuthField
                autoCapitalize="words"
                label="City"
                onChangeText={(value) => updateAddress('city', value)}
                placeholder="City"
                value={form.address.city}
              />
            </View>
            <View style={styles.fieldColumn}>
              <AuthField
                autoCapitalize="words"
                label="State"
                onChangeText={(value) => updateAddress('state', value)}
                placeholder="State"
                value={form.address.state}
              />
            </View>
          </View>
          <AuthField
            label="Postal code"
            onChangeText={(value) => updateAddress('postalCode', value)}
            placeholder="Postal code"
            value={form.address.postalCode}
          />
          <AuthError message={error} />
          <AuthButton
            label="Create branch"
            loading={creating}
            loadingLabel="Creating branch..."
            onPress={submit}
          />
        </View>

        <Text style={styles.sectionTitle}>Registered locations</Text>
        {branches.length > 0 && (
          <View style={styles.searchBar}>
            <AppIcon name="search" size={18} color={colors.muted} />
            <TextInput
              accessibilityLabel="Search branches"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setSearchQuery}
              placeholder="Search by branch, city, or manager"
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              value={searchQuery}
            />
          </View>
        )}
        {loadingBranches ? (
          <ActivityIndicator color={colors.primary} />
        ) : branches.length === 0 ? (
          <Text style={styles.emptyState}>No branches yet. Create your first location above.</Text>
        ) : filteredBranches.length === 0 ? (
          <Text style={styles.emptyState}>No branches match &quot;{searchQuery.trim()}&quot;.</Text>
        ) : (
          <View style={styles.branchList}>
            {filteredBranches.map((branch) => (
              <View key={branch.id} style={styles.branchCard}>
                <View style={styles.branchHeading}>
                  <Text style={styles.branchName}>{branch.name}</Text>
                  <Text style={styles.activeBadge}>ACTIVE</Text>
                </View>
                <Text style={styles.address}>
                  {branch.address.line1}, {branch.address.city}, {branch.address.state}{' '}
                  {branch.address.postalCode}
                </Text>
                <View style={styles.managerRow}>
                  <AppIcon name="user" size={14} color={colors.muted} />
                  <Text style={styles.manager}>
                    Branch manager: {branch.managerName ?? 'No manager assigned'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = createThemedStyles({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    gap: 12,
    maxWidth: 720,
    paddingBottom: 36,
    paddingHorizontal: 20,
    paddingTop: 24,
    width: '100%',
  },
  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
    marginTop: 8,
    padding: 16,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 12,
  },
  fieldColumn: {
    flex: 1,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 14,
  },
  searchBar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  searchInput: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  branchList: {
    gap: 10,
  },
  branchCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
    padding: 16,
  },
  branchHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  branchName: {
    color: colors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  activeBadge: {
    backgroundColor: colors.successSoft,
    borderRadius: 10,
    color: colors.success,
    fontSize: 9,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  address: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  managerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  manager: {
    color: colors.text,
    fontSize: 12,
  },
  emptyState: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    color: colors.muted,
    lineHeight: 20,
    padding: 16,
  },
});
