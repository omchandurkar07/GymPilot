import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  OperationsBranchPicker,
  OperationsButton,
  OperationsCard,
  OperationsError,
  OperationsField,
  OperationsShell,
} from '@/components/operations/operations-ui';
import { useSession } from '@/context/session-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { listMembers, type Member } from '@/services/gym-ops-api';
import {
  assignMemberToTrainer,
  createTrainer,
  listTrainers,
  type Trainer,
} from '@/services/operations-api';
import { listOwnerBranches, type OwnerBranch } from '@/services/owner-api';

export default function TrainersScreen() {
  const { accessToken, user } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [branchId, setBranchId] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const effectiveBranchId = user?.role === 'manager' ? user.branchId : branchId || undefined;

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    Promise.all([
      user?.role === 'owner' ? listOwnerBranches(accessToken) : Promise.resolve([]),
      listTrainers(accessToken, effectiveBranchId),
      listMembers(accessToken, effectiveBranchId ? { branchId: effectiveBranchId } : {}),
    ])
      .then(([branchList, trainerList, memberList]) => {
        if (!active) return;
        setBranches(branchList);
        setTrainers(trainerList);
        setMembers(memberList.filter((member) => member.status === 'active'));
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load trainers.');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [accessToken, effectiveBranchId, user?.role]);

  async function addTrainer() {
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Enter the trainer’s name.');
      return;
    }
    if (user?.role === 'owner' && branches.length > 1 && !branchId) {
      setError('Select a branch before adding a trainer.');
      return;
    }
    if (!accessToken) {
      setError('Sign in again to add a trainer.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const trainer = await createTrainer(accessToken, {
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
        name: trimmedName,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(specialty.trim() ? { specialty: specialty.trim() } : {}),
      });
      setTrainers((current) => [...current, trainer].sort((a, b) => a.name.localeCompare(b.name)));
      setName('');
      setPhone('');
      setSpecialty('');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to add trainer.');
    } finally {
      setSaving(false);
    }
  }

  async function assignMember(trainer: Trainer, member: Member) {
    if (!accessToken) return;
    setError(null);
    try {
      await assignMemberToTrainer(accessToken, trainer.id, member.id);
      setTrainers((current) =>
        current.map((item) =>
          item.id === trainer.id
            ? {
                ...item,
                assignedMembers: [
                  ...item.assignedMembers.filter((assigned) => assigned.id !== member.id),
                  { id: member.id, name: member.fullName },
                ],
              }
            : {
                ...item,
                assignedMembers: item.assignedMembers.filter((assigned) => assigned.id !== member.id),
              },
        ),
      );
    } catch (assignError) {
      setError(assignError instanceof Error ? assignError.message : 'Unable to assign member.');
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
      title="Trainer team"
      subtitle="Keep trainer contact details and specialties organized by branch.">
      <OperationsError message={error} />
      {user?.role === 'owner' && (
        <OperationsBranchPicker branches={branches} value={branchId} onChange={selectBranch} />
      )}

      <OperationsCard title="Add trainer" detail="Add a trainer to the selected branch.">
        <OperationsField label="Name" value={name} onChangeText={setName} placeholder="Trainer name" />
        <OperationsField
          label="Specialty"
          value={specialty}
          onChangeText={setSpecialty}
          placeholder="Strength, yoga, personal training…"
        />
        <OperationsField
          label="Phone (optional)"
          value={phone}
          onChangeText={setPhone}
          placeholder="+91 98765 43210"
          keyboardType="phone-pad"
        />
        <OperationsButton label={saving ? 'Saving…' : 'Add trainer'} disabled={saving} onPress={addTrainer} />
      </OperationsCard>

      <Text style={styles.sectionTitle}>Active trainers</Text>
      <OperationsField
        label="Find a member to assign"
        value={memberSearch}
        onChangeText={setMemberSearch}
        placeholder="Search members by name"
      />
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : trainers.length ? (
        trainers.map((trainer) => (
          <OperationsCard
            key={trainer.id}
            title={trainer.name}
            detail={[trainer.specialty, trainer.phone, trainer.branchName].filter(Boolean).join(' · ')}>
            <Text style={styles.assignmentHeading}>
              Assigned members ({trainer.assignedMembers.length})
            </Text>
            {trainer.assignedMembers.map((member) => (
              <Text key={member.id} style={styles.assignedMember}>
                {member.name}
              </Text>
            ))}
            {members
              .filter(
                (member) =>
                  member.branchId === trainer.branchId &&
                  member.assignedTrainerId !== trainer.id &&
                  member.fullName.toLowerCase().includes(memberSearch.trim().toLowerCase()),
              )
              .slice(0, 3)
              .map((member) => (
                <View key={member.id} style={styles.assignmentRow}>
                  <Text style={styles.memberName}>{member.fullName}</Text>
                  <OperationsButton
                    label={member.assignedTrainerId ? 'Reassign' : 'Assign'}
                    secondary
                    onPress={() => assignMember(trainer, member)}
                  />
                </View>
              ))}
          </OperationsCard>
        ))
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>No trainers yet</Text>
          <Text style={styles.emptyText}>Add your first trainer above to start building the team.</Text>
        </View>
      )}
    </OperationsShell>
  );
}

const styles = createThemedStyles({
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 6 },
  assignmentHeading: { color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 6 },
  assignedMember: { color: colors.success, fontSize: 12 },
  assignmentRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  memberName: { color: colors.muted, flex: 1, fontSize: 12 },
  emptyState: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    gap: 6,
    padding: 22,
  },
  emptyTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  emptyText: { color: colors.muted, fontSize: 12, textAlign: 'center' },
});
