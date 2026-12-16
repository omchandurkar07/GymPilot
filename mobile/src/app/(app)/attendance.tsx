import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  OperationsBranchPicker,
  OperationsButton,
  OperationsCard,
  OperationsError,
  OperationsShell,
} from '@/components/operations/operations-ui';
import { useSession } from '@/context/session-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { listMembers, type Member } from '@/services/gym-ops-api';
import { checkInMember, listAttendance, type AttendanceRecord } from '@/services/operations-api';
import { listOwnerBranches, type OwnerBranch } from '@/services/owner-api';

export default function AttendanceScreen() {
  const { accessToken, user } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [branchId, setBranchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const effectiveBranchId = user?.role === 'manager' ? user.branchId : branchId || undefined;

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    Promise.all([
      user?.role === 'owner' ? listOwnerBranches(accessToken) : Promise.resolve([]),
      listMembers(accessToken, effectiveBranchId ? { branchId: effectiveBranchId } : {}),
      listAttendance(accessToken, effectiveBranchId),
    ])
      .then(([branchList, memberList, attendanceList]) => {
        if (!active) return;
        setBranches(branchList);
        setMembers(memberList.filter((member) => member.status === 'active'));
        setAttendance(attendanceList);
        setError(null);
      })
      .catch((loadError: unknown) =>
        active &&
        setError(loadError instanceof Error ? loadError.message : 'Unable to load attendance.'),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [accessToken, effectiveBranchId, user?.role]);

  const checkedInIds = useMemo(
    () => new Set(attendance.map((record) => record.memberId)),
    [attendance],
  );
  const visibleMembers = useMemo(
    () => members.filter((member) => !effectiveBranchId || member.branchId === effectiveBranchId),
    [effectiveBranchId, members],
  );

  function selectBranch(nextBranchId: string) {
    if (nextBranchId === branchId) return;
    setBranchId(nextBranchId);
    setLoading(true);
    setError(null);
  }

  async function checkIn(member: Member) {
    if (!accessToken) return;
    setCheckingInId(member.id);
    setError(null);
    try {
      const record = await checkInMember(accessToken, {
        memberId: member.id,
        branchId: member.branchId,
      });
      setAttendance((current) => [record, ...current]);
    } catch (checkInError) {
      setError(checkInError instanceof Error ? checkInError.message : 'Unable to check in member.');
    } finally {
      setCheckingInId(null);
    }
  }

  return (
    <OperationsShell
      title="Member attendance"
      subtitle="Record today’s check-ins and see who has already arrived.">
      <OperationsError message={error} />
      {user?.role === 'owner' && (
        <OperationsBranchPicker branches={branches} value={branchId} onChange={selectBranch} />
      )}

      <View style={styles.summary}>
        <Text style={styles.summaryNumber}>{attendance.length}</Text>
        <Text style={styles.summaryLabel}>checked in today</Text>
      </View>

      <Text style={styles.sectionTitle}>Active members</Text>
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : visibleMembers.length ? (
        visibleMembers.map((member) => {
          const checkedIn = checkedInIds.has(member.id);
          return (
            <OperationsCard
              key={member.id}
              title={member.fullName}
              detail={`${member.phone}${member.branchName ? ` · ${member.branchName}` : ''}`}>
              {checkedIn ? (
                <Text style={styles.checkedIn}>Checked in today</Text>
              ) : (
                <OperationsButton
                  label={checkingInId === member.id ? 'Checking in…' : 'Check in'}
                  disabled={checkingInId !== null}
                  onPress={() => checkIn(member)}
                />
              )}
            </OperationsCard>
          );
        })
      ) : (
        <OperationsCard title="No active members" detail="Add members before recording attendance." />
      )}
    </OperationsShell>
  );
}

const styles = createThemedStyles({
  summary: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    flexDirection: 'row',
    gap: 10,
    padding: 16,
  },
  summaryNumber: { color: colors.primary, fontSize: 28, fontWeight: '800' },
  summaryLabel: { color: colors.text, fontSize: 13, fontWeight: '600' },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 6 },
  checkedIn: { color: colors.success, fontSize: 12, fontWeight: '700', paddingVertical: 8 },
});
