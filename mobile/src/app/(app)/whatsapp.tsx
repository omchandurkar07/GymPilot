import { useEffect, useMemo, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import {
  OperationsBranchPicker,
  OperationsButton,
  OperationsCard,
  OperationsError,
  OperationsShell,
} from '@/components/operations/operations-ui';
import { useSession } from '@/context/session-context';
import { createThemedStyles, formatRupees, GymPilotColors as colors } from '@/constants/gympilot';
import {
  listMembers,
  setMemberWhatsappOptIn,
  type Member,
} from '@/services/gym-ops-api';
import { listOwnerBranches, type OwnerBranch } from '@/services/owner-api';

export default function WhatsAppRemindersScreen() {
  const { accessToken, user } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [branchId, setBranchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const effectiveBranchId = user?.role === 'manager' ? user.branchId : branchId || undefined;

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    Promise.all([
      user?.role === 'owner' ? listOwnerBranches(accessToken) : Promise.resolve([]),
      listMembers(accessToken, effectiveBranchId ? { branchId: effectiveBranchId } : {}),
    ])
      .then(([branchList, memberList]) => {
        if (!active) return;
        setBranches(branchList);
        setMembers(memberList);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load reminders.');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [accessToken, effectiveBranchId, user?.role]);

  const reminderMembers = useMemo(
    () =>
      members.filter((member) => {
        const membership = member.currentMembership;
        if (!membership || member.status !== 'active') return false;
        return membership.daysRemaining <= 7 || membership.amountDue > 0;
      }),
    [members],
  );

  async function updateConsent(member: Member, optedIn: boolean) {
    if (!accessToken) return;
    setUpdatingMemberId(member.id);
    setError(null);
    try {
      const updated = await setMemberWhatsappOptIn(
        accessToken,
        member.id,
        optedIn ? 'opted_in' : 'opted_out',
      );
      setMembers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update consent.');
    } finally {
      setUpdatingMemberId(null);
    }
  }

  async function openReminder(member: Member) {
    if (member.whatsappOptIn !== 'opted_in' || !member.currentMembership) return;
    const membership = member.currentMembership;
    const phone = member.phone.replace(/\D/g, '');
    const expiry = new Date(membership.endDate).toLocaleDateString('en-IN');
    const amountDue =
      membership.amountDue > 0 ? ` There is a balance of ${formatRupees(membership.amountDue)}.` : '';
    const message = `Hi ${member.fullName}, this is a reminder from your gym about your ${membership.planName} membership, which expires on ${expiry}.${amountDue} Please contact us if you need help.`;
    try {
      await Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : 'Unable to open WhatsApp.');
    }
  }

  function selectBranch(nextBranchId: string) {
    if (nextBranchId === branchId) return;
    setBranchId(nextBranchId);
    setLoading(true);
    setError(null);
  }

  return (
    <OperationsShell
      title="WhatsApp reminders"
      subtitle="Review upcoming renewals and prepare a reminder after the member has opted in.">
      <OperationsError message={error} />
      {user?.role === 'owner' && (
        <OperationsBranchPicker branches={branches} value={branchId} onChange={selectBranch} />
      )}

      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Consent required</Text>
        <Text style={styles.noticeText}>
          Record opt-in only after the member agrees to receive WhatsApp messages. Messages are
          opened for staff review; this screen does not send automated messages.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>
        Renewal and balance reminders{loading ? '' : ` · ${reminderMembers.length}`}
      </Text>
      {loading ? (
        <Text style={styles.emptyText}>Loading member reminders…</Text>
      ) : reminderMembers.length ? (
        reminderMembers.map((member) => {
          const membership = member.currentMembership!;
          return (
            <OperationsCard
              key={member.id}
              title={member.fullName}
              detail={`${membership.planName} · ${member.phone}${member.branchName ? ` · ${member.branchName}` : ''}`}>
              <Text style={styles.membershipDetail}>
                {membership.daysRemaining < 0
                  ? `Expired ${Math.abs(membership.daysRemaining)} days ago`
                  : `Expires in ${membership.daysRemaining} days`}
                {membership.amountDue > 0 ? ` · ${formatRupees(membership.amountDue)} due` : ''}
              </Text>
              {member.whatsappOptIn === 'opted_in' ? (
                <>
                  <Text style={styles.consentStatus}>WhatsApp consent recorded</Text>
                  <OperationsButton label="Review reminder in WhatsApp" onPress={() => openReminder(member)} />
                  <OperationsButton
                    label={updatingMemberId === member.id ? 'Updating…' : 'Mark opted out'}
                    disabled={updatingMemberId !== null}
                    secondary
                    onPress={() => updateConsent(member, false)}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.optOutStatus}>
                    {member.whatsappOptIn === 'opted_out'
                      ? 'Member opted out'
                      : 'No WhatsApp consent recorded'}
                  </Text>
                  <OperationsButton
                    label={
                      updatingMemberId === member.id
                        ? 'Recording…'
                        : member.whatsappOptIn === 'opted_out'
                          ? 'Record renewed consent'
                          : 'Record member consent'
                    }
                    disabled={updatingMemberId !== null}
                    onPress={() => updateConsent(member, true)}
                  />
                </>
              )}
            </OperationsCard>
          );
        })
      ) : (
        <OperationsCard
          title="No reminders due"
          detail="Members expiring within seven days or with an outstanding balance will appear here."
        />
      )}
    </OperationsShell>
  );
}

const styles = createThemedStyles({
  notice: {
    backgroundColor: colors.warningSoft,
    borderRadius: 14,
    gap: 5,
    padding: 14,
  },
  noticeTitle: { color: colors.warning, fontSize: 13, fontWeight: '700' },
  noticeText: { color: colors.text, fontSize: 12, lineHeight: 18 },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 6 },
  membershipDetail: { color: colors.text, fontSize: 12, fontWeight: '600' },
  consentStatus: { color: colors.success, fontSize: 12, fontWeight: '700' },
  optOutStatus: { color: colors.warning, fontSize: 12, fontWeight: '700' },
  emptyText: { color: colors.muted, fontSize: 13, paddingVertical: 8 },
});
