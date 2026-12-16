import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  createThemedStyles,
  formatRupees,
  GymPilotColors as colors,
} from '@/constants/gympilot';
import { useAppTheme } from '@/context/theme-context';
import { AuthError } from '@/components/auth/auth-ui';
import { AppIcon } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useSession } from '@/context/session-context';
import {
  getOwnerReport,
  listOwnerBranches,
  listManagerRequests,
  type OwnerBranch,
  type OwnerReport,
} from '@/services/owner-api';
import { getOperationsOverview, type OperationsOverview } from '@/services/operations-api';

export default function HomeScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken, signOut, user } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [report, setReport] = useState<OwnerReport | null>(null);
  const [operationsOverview, setOperationsOverview] = useState<OperationsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const expiringMembers = useMemo(() => report?.expiringMembers ?? [], [report]);

  useEffect(() => {
    if (!accessToken) return;
    Promise.all([listOwnerBranches(accessToken), listManagerRequests(accessToken)])
      .then(([branchList, requests]) => {
        setBranches(branchList);
        setPendingRequestCount(requests.length);
      })
      .catch((loadError: unknown) =>
        setReportError(loadError instanceof Error ? loadError.message : 'Unable to load branches.'),
      );
  }, [accessToken]);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    getOwnerReport(accessToken, {
      period: 'month',
      ...(selectedBranchId ? { branchId: selectedBranchId } : {}),
    })
      .then((result) => {
        if (active) setReport(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setReportError(loadError instanceof Error ? loadError.message : 'Unable to load report.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, selectedBranchId]);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    getOperationsOverview(accessToken, selectedBranchId || undefined)
      .then((result) => {
        if (active) setOperationsOverview(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setReportError(
            loadError instanceof Error ? loadError.message : 'Unable to load operations insights.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, [accessToken, selectedBranchId]);

  function selectBranch(branchId: string | null) {
    setSelectedBranchId(branchId);
    setLoading(true);
    setReportError(null);
  }
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  async function handleSignOut() {
    setLogoutError(null);
    try {
      await signOut();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Unable to sign out.');
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <BrandLogo variant="mark" size={34} />
            <Text style={styles.brandName}>GymPilot</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={handleSignOut}
            style={styles.signOutButton}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </View>
        <AuthError message={logoutError} />
        <AuthError message={reportError} />

        {user?.profileCompleted === false && (
          <View style={styles.profileNotice}>
            <View style={styles.profileNoticeCopy}>
              <Text style={styles.profileNoticeTitle}>Complete your gym profile</Text>
              <Text style={styles.profileNoticeText}>
                Your account is ready. Add your gym name and address to finish setup.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/complete-profile')}
              style={styles.profileNoticeButton}>
              <Text style={styles.profileNoticeButtonText}>Complete now</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.greeting}>
          <Text style={styles.date}>{dateLabel}</Text>
          <Text style={styles.title}>Good morning, {user?.fullName.split(/\s+/)[0] ?? 'there'}</Text>
          <Text style={styles.subtitle}>Here&apos;s what&apos;s happening at your gym.</Text>
        </View>

        {pendingRequestCount > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(app)/manager-requests')}
            style={styles.requestCard}>
            <View style={styles.requestIcon}>
              <AppIcon name="user" size={18} color={colors.primary} />
            </View>
            <View style={styles.requestCopy}>
              <Text style={styles.requestTitle}>
                {pendingRequestCount} manager {pendingRequestCount === 1 ? 'request' : 'requests'}
              </Text>
              <Text style={styles.requestDetail}>Review pending branch access requests.</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
        )}

        <View style={styles.quickActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(app)/search')}
            style={styles.quickAction}>
            <View style={styles.quickActionIcon}>
              <AppIcon name="search" size={18} color={colors.primary} />
            </View>
            <View style={styles.quickActionCopy}>
              <Text style={styles.quickActionTitle}>Search gym</Text>
              <Text style={styles.quickActionDetail}>Find members, branches, and plans</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(app)/reports')}
            style={styles.quickAction}>
            <View style={styles.quickActionIcon}>
              <AppIcon name="home" size={18} color={colors.primary} />
            </View>
            <View style={styles.quickActionCopy}>
              <Text style={styles.quickActionTitle}>Business reports</Text>
              <Text style={styles.quickActionDetail}>Review monthly and yearly performance</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(app)/attendance')}
            style={styles.quickAction}>
            <View style={styles.quickActionIcon}>
              <AppIcon name="user" size={18} color={colors.primary} />
            </View>
            <View style={styles.quickActionCopy}>
              <Text style={styles.quickActionTitle}>Member attendance</Text>
              <Text style={styles.quickActionDetail}>Record today’s check-ins</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(app)/trainers')}
            style={styles.quickAction}>
            <View style={styles.quickActionIcon}>
              <AppIcon name="user" size={18} color={colors.primary} />
            </View>
            <View style={styles.quickActionCopy}>
              <Text style={styles.quickActionTitle}>Trainer team</Text>
              <Text style={styles.quickActionDetail}>Manage trainer profiles and assignments</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(app)/expenses')}
            style={styles.quickAction}>
            <View style={styles.quickActionIcon}>
              <AppIcon name="home" size={18} color={colors.primary} />
            </View>
            <View style={styles.quickActionCopy}>
              <Text style={styles.quickActionTitle}>Expense tracker</Text>
              <Text style={styles.quickActionDetail}>Record and review branch costs</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(app)/whatsapp')}
            style={styles.quickAction}>
            <View style={styles.quickActionIcon}>
              <AppIcon name="home" size={18} color={colors.primary} />
            </View>
            <View style={styles.quickActionCopy}>
              <Text style={styles.quickActionTitle}>WhatsApp reminders</Text>
              <Text style={styles.quickActionDetail}>Prepare reminders for opted-in members</Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
        </View>

        <View style={styles.branchPicker}>
          <Text style={styles.branchPickerLabel}>Viewing</Text>
          <View style={styles.branchChoices}>
            <BranchFilter
              label="All branches"
              selected={selectedBranchId === null}
              onPress={() => selectBranch(null)}
            />
            {branches.map((branch) => (
              <BranchFilter
                key={branch.id}
                label={branch.name}
                selected={selectedBranchId === branch.id}
                onPress={() => selectBranch(branch.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Business overview</Text>
          <Text style={styles.sectionCaption}>This month</Text>
        </View>
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : report ? (
          <View style={styles.statsGrid}>
            <StatCard
              label="Active members"
              value={report.totals.activeMembers.toLocaleString('en-IN')}
              detail="Across selected branches"
            />
            <StatCard
              label="New members"
              value={report.totals.newMembers.toLocaleString('en-IN')}
              detail="Joined this month"
              accent="blue"
            />
            <StatCard
              label="Collected"
              value={formatRupees(report.totals.collected)}
              detail="Payments received"
              accent="green"
            />
            <StatCard
              label="Outstanding"
              value={formatRupees(report.totals.due)}
              detail="Membership balance due"
              accent="blue"
            />
            {operationsOverview && (
              <>
                <StatCard
                  label="Checked in today"
                  value={operationsOverview.checkedInToday.toLocaleString('en-IN')}
                  detail="Member visits"
                  accent="green"
                />
                <StatCard
                  label="Active trainers"
                  value={operationsOverview.activeTrainers.toLocaleString('en-IN')}
                  detail="Across selected branches"
                />
                <StatCard
                  label="Expenses this month"
                  value={formatRupees(operationsOverview.monthlyExpenses)}
                  detail="Recorded branch costs"
                  accent="blue"
                />
              </>
            )}
          </View>
        ) : null}

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Expiring soon</Text>
          <Text style={styles.sectionCaption}>{expiringMembers.length} members</Text>
        </View>
        <View style={styles.memberCard}>
          {expiringMembers.map((member, index) => (
            <View key={member.id} style={[styles.memberRow, index > 0 && styles.memberDivider]}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}
                </Text>
              </View>
              <View style={styles.memberCopy}>
                <Text style={styles.memberName}>{member.name}</Text>
                <Text style={styles.memberPlan}>{member.planName}</Text>
              </View>
              <View style={styles.expiryBadge}>
                <Text style={styles.expiryText}>
                  {new Date(member.endDate).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </Text>
              </View>
            </View>
          ))}
          {expiringMembers.length === 0 && (
            <Text style={styles.emptyText}>No memberships are expiring soon at this branch.</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function BranchFilter({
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
      style={[styles.filterChip, selected && styles.filterChipSelected]}>
      <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function StatCard({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  accent?: 'blue' | 'green';
}) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.statValue,
          accent === 'blue' && styles.blueValue,
          accent === 'green' && styles.greenValue,
        ]}>
        {value}
      </Text>
      <Text style={styles.statDetail}>{detail}</Text>
    </View>
  );
}

const styles = createThemedStyles({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  topBar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  signOutButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  signOutText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  profileNotice: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
    padding: 14,
  },
  profileNoticeCopy: {
    flex: 1,
    gap: 4,
  },
  profileNoticeTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  profileNoticeText: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  profileNoticeButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  profileNoticeButtonText: {
    color: colors.surface,
    fontSize: 11,
    fontWeight: '700',
  },
  greeting: {
    paddingTop: 26,
    paddingBottom: 20,
  },
  date: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
  },
  title: {
    color: colors.text,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 5,
  },
  quickActions: {
    gap: 10,
    marginBottom: 24,
  },
  requestCard: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 11,
    marginBottom: 24,
    padding: 13,
  },
  requestIcon: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 10,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  requestCopy: {
    flex: 1,
    gap: 3,
  },
  requestTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  requestDetail: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  quickAction: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 11,
    padding: 13,
  },
  quickActionIcon: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  quickActionCopy: {
    flex: 1,
    gap: 3,
  },
  quickActionTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  quickActionDetail: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  branchPicker: {
    gap: 10,
    marginBottom: 24,
  },
  branchPickerLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  branchChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  filterChipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextSelected: {
    color: colors.primary,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
    marginTop: 4,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  sectionCaption: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '500',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    width: '48%',
    flexGrow: 1,
    minHeight: 118,
    padding: 15,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-between',
  },
  statLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  statValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginTop: 8,
    marginBottom: 4,
  },
  blueValue: {
    color: colors.primary,
  },
  greenValue: {
    color: colors.success,
  },
  statDetail: {
    color: colors.muted,
    fontSize: 10,
  },
  memberCard: {
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  memberRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 11,
  },
  memberDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  memberCopy: {
    flex: 1,
    gap: 3,
  },
  memberName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  memberPlan: {
    color: colors.muted,
    fontSize: 11,
  },
  expiryBadge: {
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 6,
    backgroundColor: colors.warningSoft,
  },
  expiryText: {
    color: colors.warning,
    fontSize: 10,
    fontWeight: '700',
  },
  emptyText: {
    padding: 16,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
});
