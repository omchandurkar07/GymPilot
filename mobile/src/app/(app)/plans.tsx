import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthButton, AuthError, AuthField } from '@/components/auth/auth-ui';
import { AppIcon } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import {
  createMembershipPlan,
  listMembershipPlans,
  updateMembershipPlan,
  type MembershipPlan,
  type PlanType,
} from '@/services/gym-ops-api';
import { listOwnerBranches, type OwnerBranch } from '@/services/owner-api';

const emptyForm = {
  name: '',
  price: '',
  duration: '',
  description: '',
};

const planTypes: { label: string; value: PlanType }[] = [
  { label: 'Monthly', value: 'monthly' },
  { label: 'Quarterly', value: 'quarterly' },
  { label: 'Half-yearly', value: 'half_yearly' },
  { label: 'Yearly', value: 'yearly' },
  { label: 'Custom', value: 'custom' },
];

export default function PlansScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [planType, setPlanType] = useState<PlanType>('monthly');
  const [durationUnit, setDurationUnit] = useState<'month' | 'day'>('month');
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visiblePlans = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return plans.filter(
      (plan) =>
        plan.branchId === selectedBranchId &&
        (showArchived || plan.status === 'active') &&
        (!query ||
          plan.name.toLowerCase().includes(query) ||
          (plan.description ?? '').toLowerCase().includes(query)),
    );
  }, [plans, searchQuery, selectedBranchId, showArchived]);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;

    Promise.all([
      listOwnerBranches(accessToken),
      listMembershipPlans(accessToken),
      listMembershipPlans(accessToken, undefined, 'archived'),
    ])
      .then(([branchList, activePlans, archivedPlans]) => {
        if (!active) return;
        setBranches(branchList);
        setPlans([...activePlans, ...archivedPlans]);
        setSelectedBranchId(branchList[0]?.id ?? '');
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load plans.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  async function submitPlan() {
    setError(null);
    const price = Number(form.price);
    const duration = Number(form.duration);
    if (
      !selectedBranchId ||
      form.name.trim().length < 2 ||
      !Number.isInteger(price) ||
      price < 0 ||
      !Number.isInteger(duration) ||
      duration < 1
    ) {
      setError('Enter a plan name, a non-negative whole price, and a valid duration.');
      return;
    }
    if (!accessToken) {
      setError('Sign in again to create a plan.');
      return;
    }

    setSaving(true);
    try {
      const plan = await createMembershipPlan(accessToken, {
        branchId: selectedBranchId,
        name: form.name.trim(),
        planType,
        duration: { unit: durationUnit, value: duration },
        price,
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
      });
      setPlans((current) => [...current, plan].sort((a, b) => a.price - b.price));
      setForm(emptyForm);
      setPlanType('monthly');
      setDurationUnit('month');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create the plan.');
    } finally {
      setSaving(false);
    }
  }

  async function togglePlan(plan: MembershipPlan) {
    if (!accessToken) return;
    const nextStatus = plan.status === 'active' ? 'archived' : 'active';
    setUpdatingId(plan.id);
    setError(null);
    try {
      const updated = await updateMembershipPlan(accessToken, plan.id, { status: nextStatus });
      setPlans((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update the plan.');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · OWNER</Text>
        </View>
        <Text style={styles.title}>Membership plans</Text>
        <Text style={styles.subtitle}>Set branch-specific pricing and membership durations.</Text>

        {branches.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.label}>Branch</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {branches.map((branch) => (
                <ChoiceChip
                  key={branch.id}
                  label={branch.name}
                  selected={selectedBranchId === branch.id}
                  onPress={() => setSelectedBranchId(branch.id)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Create a plan</Text>
          <AuthField
            autoCapitalize="words"
            label="Plan name"
            onChangeText={(name) => setForm((current) => ({ ...current, name }))}
            placeholder="Strength Monthly"
            value={form.name}
          />
          <View style={styles.fieldRow}>
            <View style={styles.fieldColumn}>
              <AuthField
                keyboardType="number-pad"
                label="Price (₹)"
                onChangeText={(price) => setForm((current) => ({ ...current, price }))}
                placeholder="2500"
                value={form.price}
              />
            </View>
            <View style={styles.fieldColumn}>
              <AuthField
                keyboardType="number-pad"
                label="Duration"
                onChangeText={(duration) => setForm((current) => ({ ...current, duration }))}
                placeholder="1"
                value={form.duration}
              />
            </View>
          </View>
          <Text style={styles.label}>Plan type</Text>
          <View style={styles.chips}>
            {planTypes.map((type) => (
              <ChoiceChip
                key={type.value}
                label={type.label}
                selected={planType === type.value}
                onPress={() => setPlanType(type.value)}
              />
            ))}
          </View>
          <Text style={styles.label}>Duration unit</Text>
          <View style={styles.chips}>
            <ChoiceChip
              label="Months"
              selected={durationUnit === 'month'}
              onPress={() => setDurationUnit('month')}
            />
            <ChoiceChip
              label="Days"
              selected={durationUnit === 'day'}
              onPress={() => setDurationUnit('day')}
            />
          </View>
          <AuthField
            label="Description (optional)"
            onChangeText={(description) => setForm((current) => ({ ...current, description }))}
            placeholder="What is included"
            value={form.description}
          />
          <AuthError message={error} />
          <AuthButton
            label="Create plan"
            loading={saving}
            loadingLabel="Creating plan..."
            onPress={submitPlan}
          />
        </View>

        <View style={styles.listHeading}>
          <Text style={styles.sectionTitle}>Available plans</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: showArchived }}
            onPress={() => setShowArchived((current) => !current)}
            style={styles.archiveToggle}>
            <Text style={styles.archiveToggleText}>
              {showArchived ? 'Hide archived' : 'Show archived'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.searchBar}>
          <AppIcon name="search" size={18} color={colors.muted} />
          <TextInput
            accessibilityLabel="Search plans"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setSearchQuery}
            placeholder="Search plan name or description"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={searchQuery}
          />
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : visiblePlans.length === 0 ? (
          <Text style={styles.emptyState}>No plans match the selected filters.</Text>
        ) : (
          <View style={styles.planList}>
            {visiblePlans.map((plan) => (
              <View key={plan.id} style={styles.planCard}>
                <View style={styles.planHeader}>
                  <View style={styles.planCopy}>
                    <Text style={styles.planName}>{plan.name}</Text>
                    <Text style={styles.planMeta}>
                      {plan.duration.value}{' '}
                      {plan.duration.unit === 'month'
                        ? plan.duration.value === 1
                          ? 'month'
                          : 'months'
                        : plan.duration.value === 1
                          ? 'day'
                          : 'days'}
                    </Text>
                  </View>
                  <Text style={styles.planPrice}>₹{plan.price.toLocaleString('en-IN')}</Text>
                </View>
                {plan.description ? <Text style={styles.description}>{plan.description}</Text> : null}
                <View style={styles.planFooter}>
                  <Text
                    style={[
                      styles.statusBadge,
                      plan.status === 'active' ? styles.activeBadge : styles.archivedBadge,
                    ]}>
                    {plan.status.toUpperCase()}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={updatingId === plan.id}
                    onPress={() => togglePlan(plan)}
                    style={styles.planAction}>
                    <Text style={styles.planActionText}>
                      {updatingId === plan.id
                        ? 'Updating...'
                        : plan.status === 'active'
                          ? 'Archive plan'
                          : 'Restore plan'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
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
  content: {
    alignSelf: 'center',
    gap: 12,
    maxWidth: 720,
    paddingBottom: 36,
    paddingHorizontal: 20,
    paddingTop: 24,
    width: '100%',
  },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.text, fontSize: 27, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  section: { gap: 8, marginTop: 8 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  choiceChipSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  choiceText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  choiceTextSelected: { color: colors.primary },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
    marginTop: 8,
    padding: 16,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  fieldRow: { flexDirection: 'row', gap: 12 },
  fieldColumn: { flex: 1 },
  listHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  archiveToggle: { paddingHorizontal: 6, paddingVertical: 6 },
  archiveToggleText: { color: colors.primary, fontSize: 11, fontWeight: '700' },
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
  searchInput: { color: colors.text, flex: 1, fontSize: 14, paddingVertical: 10 },
  planList: { gap: 10 },
  planCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  planHeader: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  planCopy: { flex: 1, gap: 3 },
  planName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  planMeta: { color: colors.muted, fontSize: 11 },
  planPrice: { color: colors.primary, fontSize: 18, fontWeight: '700' },
  description: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  planFooter: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  statusBadge: {
    borderRadius: 10,
    fontSize: 9,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  activeBadge: { backgroundColor: colors.successSoft, color: colors.success },
  archivedBadge: { backgroundColor: colors.warningSoft, color: colors.warning },
  planAction: { paddingHorizontal: 6, paddingVertical: 6 },
  planActionText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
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
