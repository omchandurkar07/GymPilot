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
import { createThemedStyles, formatRupees, GymPilotColors as colors } from '@/constants/gympilot';
import {
  createExpense,
  getOperationsOverview,
  listExpenses,
  type Expense,
  type OperationsOverview,
} from '@/services/operations-api';
import { listOwnerBranches, type OwnerBranch } from '@/services/owner-api';

export default function ExpensesScreen() {
  const { accessToken, user } = useSession();
  const [branches, setBranches] = useState<OwnerBranch[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [overview, setOverview] = useState<OperationsOverview | null>(null);
  const [branchId, setBranchId] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const effectiveBranchId = user?.role === 'manager' ? user.branchId : branchId || undefined;

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;
    Promise.all([
      user?.role === 'owner' ? listOwnerBranches(accessToken) : Promise.resolve([]),
      listExpenses(accessToken, effectiveBranchId),
      getOperationsOverview(accessToken, effectiveBranchId),
    ])
      .then(([branchList, expenseList, operationsOverview]) => {
        if (!active) return;
        setBranches(branchList);
        setExpenses(expenseList);
        setOverview(operationsOverview);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load expenses.');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [accessToken, effectiveBranchId, user?.role]);

  async function saveExpense() {
    const parsedAmount = Number(amount);
    if (
      category.trim().length < 2 ||
      !Number.isInteger(parsedAmount) ||
      parsedAmount < 1 ||
      (user?.role === 'owner' && branches.length > 1 && !branchId)
    ) {
      setError('Choose a branch, enter a category, and enter a positive whole-rupee amount.');
      return;
    }
    if (!accessToken) {
      setError('Sign in again to record an expense.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const expense = await createExpense(accessToken, {
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
        category: category.trim(),
        amount: parsedAmount,
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      setExpenses((current) => [expense, ...current].slice(0, 100));
      setOverview((current) =>
        current ? { ...current, monthlyExpenses: current.monthlyExpenses + expense.amount } : current,
      );
      setCategory('');
      setAmount('');
      setDescription('');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to record expense.');
    } finally {
      setSaving(false);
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
      title="Expenses"
      subtitle="Track branch costs and review the most recent records.">
      <OperationsError message={error} />
      {user?.role === 'owner' && (
        <OperationsBranchPicker branches={branches} value={branchId} onChange={selectBranch} />
      )}

      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Recorded this month</Text>
        <Text style={styles.totalValue}>{formatRupees(overview?.monthlyExpenses ?? 0)}</Text>
      </View>

      <OperationsCard title="Record an expense">
        <OperationsField
          label="Category"
          value={category}
          onChangeText={setCategory}
          placeholder="Rent, utilities, equipment…"
        />
        <OperationsField
          label="Amount (₹)"
          value={amount}
          onChangeText={setAmount}
          placeholder="0"
          keyboardType="numeric"
        />
        <OperationsField
          label="Description (optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="What was this expense for?"
          multiline
        />
        <OperationsButton
          label={saving ? 'Saving…' : 'Save expense'}
          disabled={saving}
          onPress={saveExpense}
        />
      </OperationsCard>

      <Text style={styles.sectionTitle}>Recent expenses</Text>
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : expenses.length ? (
        expenses.map((expense) => (
          <OperationsCard
            key={expense.id}
            title={expense.category}
            detail={`${expense.branchName} · ${new Date(expense.occurredAt).toLocaleDateString('en-IN')}`}>
            <Text style={styles.amount}>{formatRupees(expense.amount)}</Text>
            {expense.description ? <Text style={styles.description}>{expense.description}</Text> : null}
          </OperationsCard>
        ))
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>No expenses recorded</Text>
          <Text style={styles.emptyText}>New expense entries will show here.</Text>
        </View>
      )}
    </OperationsShell>
  );
}

const styles = createThemedStyles({
  totalCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    gap: 5,
    padding: 16,
  },
  totalLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  totalValue: { color: colors.primary, fontSize: 24, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 6 },
  amount: { color: colors.warning, fontSize: 16, fontWeight: '700' },
  description: { color: colors.muted, fontSize: 12 },
  emptyState: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    gap: 6,
    padding: 22,
  },
  emptyTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  emptyText: { color: colors.muted, fontSize: 12 },
});
