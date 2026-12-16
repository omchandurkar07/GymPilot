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
  createMember,
  listMembers,
  listMembershipPlans,
  recordMembershipPayment,
  updateMemberStatus,
  type Member,
  type MembershipPlan,
  type MembershipStatus,
} from '@/services/gym-ops-api';
import { listOwnerBranches, type OwnerBranch } from '@/services/owner-api';

type Gender = 'male' | 'female' | 'other' | 'undisclosed';
type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer';

const emptyForm = {
  fullName: '',
  phone: '',
  email: '',
  age: '',
  address: '',
};

const membershipFilters: { label: string; value: MembershipStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Expiring', value: 'expired' },
  { label: 'No plan', value: 'none' },
];

export default function MembersScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [membershipFilter, setMembershipFilter] = useState<MembershipStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [gender, setGender] = useState<Gender>('undisclosed');
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [paymentMemberId, setPaymentMemberId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const branchPlans = useMemo(
    () => plans.filter((plan) => plan.branchId === selectedBranchId),
    [plans, selectedBranchId],
  );
  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return members.filter((member) => {
      const matchesQuery =
        !query ||
        member.fullName.toLowerCase().includes(query) ||
        member.phone.includes(query) ||
        (member.email ?? '').toLowerCase().includes(query);
      const matchesMembership =
        membershipFilter === 'all' || member.membershipStatus === membershipFilter;
      return matchesQuery && matchesMembership;
    });
  }, [members, membershipFilter, searchQuery]);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;

    Promise.all([listOwnerBranches(accessToken), listMembershipPlans(accessToken)])
      .then(async ([branchList, planList]) => {
        if (!active) return;
        setBranches(branchList);
        setPlans(planList);
        const branchId = branchList[0]?.id ?? '';
        setSelectedBranchId(branchId);
        if (branchId) {
          const memberList = await listMembers(accessToken, { branchId });
          if (active) setMembers(memberList);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load members.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  async function selectBranch(branchId: string) {
    setSelectedBranchId(branchId);
    setSelectedPlanId('');
    setLoading(true);
    setError(null);
    if (!accessToken) return;
    try {
      setMembers(await listMembers(accessToken, { branchId }));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load members.');
    } finally {
      setLoading(false);
    }
  }

  async function submitMember() {
    setError(null);
    const phone = form.phone.trim();
    if (!selectedBranchId || !form.fullName.trim() || !/^\+[1-9]\d{7,14}$/.test(phone)) {
      setError('Select a branch, enter a name, and use a valid phone number starting with +.');
      return;
    }
    if (!accessToken) {
      setError('Sign in again to add a member.');
      return;
    }
    const paid = amountPaid.trim() ? Number(amountPaid) : 0;
    if (!Number.isInteger(paid) || paid < 0) {
      setError('Initial payment must be a non-negative whole amount.');
      return;
    }

    setCreating(true);
    try {
      const member = await createMember(accessToken, {
        branchId: selectedBranchId,
        fullName: form.fullName.trim(),
        phone,
        ...(form.email.trim() ? { email: form.email.trim().toLowerCase() } : {}),
        gender,
        ...(form.age.trim() ? { age: Number(form.age) } : {}),
        ...(form.address.trim() ? { address: form.address.trim() } : {}),
        ...(selectedPlanId
          ? {
              membership: {
                planId: selectedPlanId,
                amountPaid: paid,
                paymentMethod: initialPaymentMethod,
              },
            }
          : {}),
      });
      setMembers((current) => [member, ...current]);
      setForm(emptyForm);
      setGender('undisclosed');
      setSelectedPlanId('');
      setAmountPaid('');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to add the member.');
    } finally {
      setCreating(false);
    }
  }

  async function toggleMemberStatus(member: Member) {
    if (!accessToken) return;
    const nextStatus = member.status === 'active' ? 'inactive' : 'active';
    setUpdatingId(member.id);
    setError(null);
    try {
      const updated = await updateMemberStatus(accessToken, member.id, nextStatus);
      setMembers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update the member.');
    } finally {
      setUpdatingId(null);
    }
  }

  async function submitPayment(member: Member) {
    if (!accessToken || !member.currentMembership) return;
    const amount = Number(paymentAmount);
    if (
      !Number.isInteger(amount) ||
      amount < 1 ||
      amount > member.currentMembership.amountDue
    ) {
      setError(`Enter a payment between ₹1 and ₹${member.currentMembership.amountDue}.`);
      return;
    }

    setRecordingPayment(true);
    setError(null);
    try {
      const updated = await recordMembershipPayment(
        accessToken,
        member.currentMembership.id,
        { amount, paymentMethod },
      );
      setMembers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setPaymentMemberId(null);
      setPaymentAmount('');
    } catch (paymentError) {
      setError(
        paymentError instanceof Error ? paymentError.message : 'Unable to record the payment.',
      );
    } finally {
      setRecordingPayment(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · OWNER</Text>
        </View>
        <Text style={styles.title}>Members</Text>
        <Text style={styles.subtitle}>Add members, assign plans, and manage active access.</Text>

        {branches.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.label}>Branch</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {branches.map((branch) => (
                <ChoiceChip
                  key={branch.id}
                  label={branch.name}
                  selected={selectedBranchId === branch.id}
                  onPress={() => selectBranch(branch.id)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add a member</Text>
          <AuthField
            autoCapitalize="words"
            label="Full name"
            onChangeText={(fullName) => setForm((current) => ({ ...current, fullName }))}
            placeholder="Member name"
            value={form.fullName}
          />
          <AuthField
            keyboardType="phone-pad"
            label="Phone"
            onChangeText={(phone) => setForm((current) => ({ ...current, phone }))}
            placeholder="+919876543210"
            value={form.phone}
          />
          <View style={styles.fieldRow}>
            <View style={styles.fieldColumn}>
              <AuthField
                keyboardType="email-address"
                label="Email (optional)"
                onChangeText={(email) => setForm((current) => ({ ...current, email }))}
                placeholder="name@example.com"
                value={form.email}
              />
            </View>
            <View style={styles.compactColumn}>
              <AuthField
                keyboardType="number-pad"
                label="Age"
                onChangeText={(age) => setForm((current) => ({ ...current, age }))}
                placeholder="25"
                value={form.age}
              />
            </View>
          </View>
          <Text style={styles.label}>Gender</Text>
          <View style={styles.chips}>
            {(['undisclosed', 'male', 'female', 'other'] as Gender[]).map((option) => (
              <ChoiceChip
                key={option}
                label={option === 'undisclosed' ? 'Not specified' : option}
                selected={gender === option}
                onPress={() => setGender(option)}
              />
            ))}
          </View>
          <AuthField
            autoCapitalize="words"
            label="Address (optional)"
            onChangeText={(address) => setForm((current) => ({ ...current, address }))}
            placeholder="Member address"
            value={form.address}
          />

          {branchPlans.length > 0 && (
            <>
              <Text style={styles.label}>Membership plan (optional)</Text>
              <View style={styles.chips}>
                <ChoiceChip
                  label="No plan"
                  selected={!selectedPlanId}
                  onPress={() => setSelectedPlanId('')}
                />
                {branchPlans.map((plan) => (
                  <ChoiceChip
                    key={plan.id}
                    label={`${plan.name} · ₹${plan.price.toLocaleString('en-IN')}`}
                    selected={selectedPlanId === plan.id}
                    onPress={() => setSelectedPlanId(plan.id)}
                  />
                ))}
              </View>
              {selectedPlanId && (
                <>
                  <AuthField
                    keyboardType="number-pad"
                    label="Initial payment (₹)"
                    onChangeText={setAmountPaid}
                    placeholder="0"
                    value={amountPaid}
                  />
                  <Text style={styles.label}>Payment method</Text>
                  <View style={styles.chips}>
                    {(['cash', 'upi', 'card', 'bank_transfer'] as PaymentMethod[]).map((method) => (
                      <ChoiceChip
                        key={method}
                        label={method === 'bank_transfer' ? 'Bank transfer' : method.toUpperCase()}
                        selected={initialPaymentMethod === method}
                        onPress={() => setInitialPaymentMethod(method)}
                      />
                    ))}
                  </View>
                </>
              )}
            </>
          )}

          <AuthError message={error} />
          <AuthButton
            label="Add member"
            loading={creating}
            loadingLabel="Adding member..."
            onPress={submitMember}
          />
        </View>

        <View style={styles.listHeading}>
          <Text style={styles.sectionTitle}>Registered members</Text>
          <Text style={styles.count}>{members.length}</Text>
        </View>
        <View style={styles.searchBar}>
          <AppIcon name="search" size={18} color={colors.muted} />
          <TextInput
            accessibilityLabel="Search members"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setSearchQuery}
            placeholder="Search name, phone, or email"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={searchQuery}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {membershipFilters.map((filter) => (
            <ChoiceChip
              key={filter.value}
              label={filter.label}
              selected={membershipFilter === filter.value}
              onPress={() => setMembershipFilter(filter.value)}
            />
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : filteredMembers.length === 0 ? (
          <Text style={styles.emptyState}>No members match the selected filters.</Text>
        ) : (
          <View style={styles.memberList}>
            {filteredMembers.map((member) => (
              <View key={member.id} style={styles.memberCard}>
                <View style={styles.memberHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {member.fullName
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')
                        .toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.memberCopy}>
                    <Text style={styles.memberName}>{member.fullName}</Text>
                    <Text style={styles.memberMeta}>{member.phone}</Text>
                  </View>
                  <Text
                    style={[
                      styles.statusBadge,
                      member.status === 'active' ? styles.activeBadge : styles.inactiveBadge,
                    ]}>
                    {member.status.toUpperCase()}
                  </Text>
                </View>
                {member.currentMembership ? (
                  <>
                    <View style={styles.membershipRow}>
                      <View style={styles.membershipCopy}>
                        <Text style={styles.planName}>{member.currentMembership.planName}</Text>
                        <Text style={styles.memberMeta}>
                          {member.membershipStatus === 'expired'
                            ? 'Membership expired'
                            : `${member.currentMembership.daysRemaining} days remaining`}
                          {member.currentMembership.amountDue > 0
                            ? ` · ₹${member.currentMembership.amountDue.toLocaleString('en-IN')} due`
                            : ''}
                        </Text>
                      </View>
                      <Text style={styles.membershipStatus}>
                        {member.currentMembership.paymentStatus.toUpperCase()}
                      </Text>
                    </View>
                    {member.currentMembership.amountDue > 0 &&
                      (paymentMemberId === member.id ? (
                        <View style={styles.paymentPanel}>
                          <AuthField
                            keyboardType="number-pad"
                            label={`Payment amount (up to ₹${member.currentMembership.amountDue})`}
                            onChangeText={setPaymentAmount}
                            placeholder="0"
                            value={paymentAmount}
                          />
                          <View style={styles.chips}>
                            {(['cash', 'upi', 'card', 'bank_transfer'] as PaymentMethod[]).map(
                              (method) => (
                                <ChoiceChip
                                  key={method}
                                  label={
                                    method === 'bank_transfer' ? 'Bank transfer' : method.toUpperCase()
                                  }
                                  selected={paymentMethod === method}
                                  onPress={() => setPaymentMethod(method)}
                                />
                              ),
                            )}
                          </View>
                          <View style={styles.paymentActions}>
                            <Pressable
                              accessibilityRole="button"
                              disabled={recordingPayment}
                              onPress={() => {
                                setPaymentMemberId(null);
                                setPaymentAmount('');
                              }}
                              style={styles.cancelPayment}>
                              <Text style={styles.cancelPaymentText}>Cancel</Text>
                            </Pressable>
                            <AuthButton
                              label="Record payment"
                              loading={recordingPayment}
                              loadingLabel="Recording..."
                              onPress={() => submitPayment(member)}
                            />
                          </View>
                        </View>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setPaymentMemberId(member.id);
                            setPaymentAmount(String(member.currentMembership?.amountDue ?? ''));
                          }}
                          style={styles.collectPayment}>
                          <Text style={styles.collectPaymentText}>Collect payment</Text>
                        </Pressable>
                      ))}
                  </>
                ) : (
                  <Text style={styles.noPlan}>No membership plan assigned.</Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  disabled={updatingId === member.id}
                  onPress={() => toggleMemberStatus(member)}
                  style={styles.statusAction}>
                  <Text style={styles.statusActionText}>
                    {updatingId === member.id
                      ? 'Updating...'
                      : member.status === 'active'
                        ? 'Mark inactive'
                        : 'Reactivate member'}
                  </Text>
                </Pressable>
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
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    backgroundColor: colors.surface,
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
  compactColumn: { width: 82 },
  listHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  count: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 9,
    paddingVertical: 4,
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
  searchInput: { color: colors.text, flex: 1, fontSize: 14, paddingVertical: 10 },
  memberList: { gap: 10 },
  memberCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  memberHeader: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  avatarText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  memberCopy: { flex: 1, gap: 3 },
  memberName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  memberMeta: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  statusBadge: {
    borderRadius: 10,
    fontSize: 9,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  activeBadge: { backgroundColor: colors.successSoft, color: colors.success },
  inactiveBadge: { backgroundColor: colors.warningSoft, color: colors.warning },
  membershipRow: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
  },
  membershipCopy: { flex: 1, gap: 2 },
  planName: { color: colors.text, fontSize: 12, fontWeight: '600' },
  membershipStatus: { color: colors.primary, fontSize: 9, fontWeight: '800' },
  noPlan: { color: colors.muted, fontSize: 12 },
  paymentPanel: {
    backgroundColor: colors.background,
    borderRadius: 10,
    gap: 8,
    padding: 10,
  },
  paymentActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  cancelPayment: { paddingHorizontal: 10, paddingVertical: 10 },
  cancelPaymentText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  collectPayment: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  collectPaymentText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  statusAction: { alignSelf: 'flex-start', paddingVertical: 6 },
  statusActionText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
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
