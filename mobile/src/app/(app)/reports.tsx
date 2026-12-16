import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthError } from '@/components/auth/auth-ui';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import {
  getOwnerReport,
  listOwnerBranches,
  type OwnerBranch,
  type OwnerReport,
} from '@/services/owner-api';

type ReportPeriod = 'month' | 'year';

export default function ReportsScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [report, setReport] = useState<OwnerReport | null>(null);
  const [period, setPeriod] = useState<ReportPeriod>('month');
  const [offset, setOffset] = useState(0);
  const [branchId, setBranchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    listOwnerBranches(accessToken)
      .then(setBranches)
      .catch((loadError: unknown) =>
        setError(loadError instanceof Error ? loadError.message : 'Unable to load branches.'),
      );
  }, [accessToken]);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    getOwnerReport(accessToken, {
      period,
      offset,
      ...(branchId ? { branchId } : {}),
    })
      .then((result) => {
        if (active) setReport(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load the report.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, branchId, offset, period]);

  function selectPeriod(nextPeriod: ReportPeriod, nextOffset: number) {
    setPeriod(nextPeriod);
    setOffset(nextOffset);
    setLoading(true);
    setError(null);
  }

  function selectBranch(nextBranchId: string) {
    setBranchId(nextBranchId);
    setLoading(true);
    setError(null);
  }

  const rangeLabel = useMemo(() => {
    if (!report) return '';
    const start = new Date(report.startDate);
    const end = new Date(report.endDate);
    if (report.period === 'year') {
      return String(start.getUTCFullYear());
    }
    return `${start.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })} – ${new Date(end.getTime() - 1).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })}`;
  }, [report]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · OWNER</Text>
        </View>
        <Text style={styles.title}>Business reports</Text>
        <Text style={styles.subtitle}>Review real gym performance for any month or year.</Text>

        <View style={styles.filterCard}>
          <Text style={styles.label}>Report period</Text>
          <View style={styles.chips}>
            <ChoiceChip label="This month" selected={period === 'month' && offset === 0} onPress={() => selectPeriod('month', 0)} />
            <ChoiceChip label="Last month" selected={period === 'month' && offset === 1} onPress={() => selectPeriod('month', 1)} />
            <ChoiceChip label="This year" selected={period === 'year' && offset === 0} onPress={() => selectPeriod('year', 0)} />
            <ChoiceChip label="Last year" selected={period === 'year' && offset === 1} onPress={() => selectPeriod('year', 1)} />
          </View>
          {branches.length > 0 && (
            <>
              <Text style={styles.label}>Branch</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <ChoiceChip label="All branches" selected={!branchId} onPress={() => selectBranch('')} />
                {branches.map((branch) => (
                  <ChoiceChip
                    key={branch.id}
                    label={branch.name}
                    selected={branchId === branch.id}
                    onPress={() => selectBranch(branch.id)}
                  />
                ))}
              </ScrollView>
            </>
          )}
        </View>

        <AuthError message={error} />
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : report ? (
          <>
            <View style={styles.reportHeading}>
              <Text style={styles.reportTitle}>{rangeLabel}</Text>
              <Text style={styles.reportCaption}>Live data</Text>
            </View>
            <View style={styles.statsGrid}>
              <Metric label="Active members" value={report.totals.activeMembers.toLocaleString('en-IN')} />
              <Metric label="New members" value={report.totals.newMembers.toLocaleString('en-IN')} />
              <Metric label="Memberships" value={report.totals.memberships.toLocaleString('en-IN')} />
              <Metric label="Collected" value={formatRupees(report.totals.collected)} accent="blue" />
              <Metric label="Outstanding" value={formatRupees(report.totals.due)} accent="warning" />
              <Metric label="Expiring in 30 days" value={report.totals.expiring.toLocaleString('en-IN')} />
            </View>

            <Text style={styles.sectionTitle}>Branch breakdown</Text>
            <View style={styles.branchList}>
              {report.branches.map((branch) => (
                <View key={branch.id} style={styles.branchCard}>
                  <Text style={styles.branchName}>{branch.name}</Text>
                  <View style={styles.branchMetrics}>
                    <Text style={styles.branchMetric}>{branch.activeMembers} active</Text>
                    <Text style={styles.branchMetric}>{branch.newMembers} new</Text>
                    <Text style={styles.branchMetric}>{formatRupees(branch.collected)} collected</Text>
                    <Text style={styles.branchMetric}>{formatRupees(branch.due)} due</Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : null}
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
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.choiceChip, selected && styles.choiceChipSelected]}>
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function Metric({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: 'blue' | 'warning';
}) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, accent === 'blue' && styles.blueValue, accent === 'warning' && styles.warningValue]}>{value}</Text>
    </View>
  );
}

function formatRupees(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

const styles = createThemedStyles({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  content: { alignSelf: 'center', gap: 12, maxWidth: 720, paddingBottom: 36, paddingHorizontal: 20, paddingTop: 24, width: '100%' },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.text, fontSize: 27, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  filterCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 16, borderWidth: 1, gap: 10, padding: 14 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: { backgroundColor: colors.background, borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  choiceChipSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  choiceText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  choiceTextSelected: { color: colors.primary },
  reportHeading: { alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  reportTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  reportCaption: { color: colors.success, fontSize: 11, fontWeight: '700' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 14, borderWidth: 1, flexGrow: 1, minHeight: 92, minWidth: '47%', padding: 14 },
  metricLabel: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  metricValue: { color: colors.text, fontSize: 21, fontWeight: '700', marginTop: 10 },
  blueValue: { color: colors.primary },
  warningValue: { color: colors.warning },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 12 },
  branchList: { gap: 10 },
  branchCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 14, borderWidth: 1, gap: 10, padding: 14 },
  branchName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  branchMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  branchMetric: { backgroundColor: colors.background, borderRadius: 8, color: colors.muted, fontSize: 11, paddingHorizontal: 8, paddingVertical: 6 },
});
