import { apiRequest } from '@/services/api-client';

export type AttendanceRecord = {
  id: string;
  memberId: string;
  memberName: string;
  branchId: string;
  branchName: string;
  checkedInAt: string;
};

export type Trainer = {
  id: string;
  branchId: string;
  branchName: string;
  name: string;
  phone?: string;
  specialty?: string;
  status: 'active' | 'archived';
  assignedMembers: { id: string; name: string }[];
};

export type Expense = {
  id: string;
  branchId: string;
  branchName: string;
  category: string;
  amount: number;
  description?: string;
  occurredAt: string;
};

export type OperationsOverview = {
  checkedInToday: number;
  activeTrainers: number;
  monthlyExpenses: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function requiredString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (typeof value !== 'string') throw new Error('The server returned incomplete operations data.');
  return value;
}

function parseAttendance(value: unknown): AttendanceRecord {
  if (!isRecord(value)) throw new Error('The server returned invalid attendance data.');
  return {
    id: requiredString(value, 'id'),
    memberId: requiredString(value, 'memberId'),
    memberName: requiredString(value, 'memberName'),
    branchId: requiredString(value, 'branchId'),
    branchName: requiredString(value, 'branchName'),
    checkedInAt: requiredString(value, 'checkedInAt'),
  };
}

function parseTrainer(value: unknown): Trainer {
  if (!isRecord(value)) throw new Error('The server returned invalid trainer data.');
  return {
    id: requiredString(value, 'id'),
    branchId: requiredString(value, 'branchId'),
    branchName: requiredString(value, 'branchName'),
    name: requiredString(value, 'name'),
    ...(typeof value.phone === 'string' ? { phone: value.phone } : {}),
    ...(typeof value.specialty === 'string' ? { specialty: value.specialty } : {}),
    status: value.status === 'archived' ? 'archived' : 'active',
    assignedMembers: Array.isArray(value.assignedMembers)
      ? value.assignedMembers.map((member) => {
          if (!isRecord(member)) throw new Error('The server returned invalid trainer assignments.');
          return {
            id: requiredString(member, 'id'),
            name: requiredString(member, 'name'),
          };
        })
      : [],
  };
}

function parseExpense(value: unknown): Expense {
  if (!isRecord(value) || typeof value.amount !== 'number') {
    throw new Error('The server returned invalid expense data.');
  }
  return {
    id: requiredString(value, 'id'),
    branchId: requiredString(value, 'branchId'),
    branchName: requiredString(value, 'branchName'),
    category: requiredString(value, 'category'),
    amount: value.amount,
    ...(typeof value.description === 'string' ? { description: value.description } : {}),
    occurredAt: requiredString(value, 'occurredAt'),
  };
}

function branchQuery(branchId?: string) {
  return branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
}

export async function listAttendance(accessToken: string, branchId?: string) {
  const response = await apiRequest(`/attendance${branchQuery(branchId)}`, { accessToken });
  if (!isRecord(response) || !Array.isArray(response.attendance)) {
    throw new Error('The server returned an invalid attendance list.');
  }
  return response.attendance.map(parseAttendance);
}

export async function checkInMember(
  accessToken: string,
  input: { memberId: string; branchId?: string },
) {
  const response = await apiRequest('/attendance/check-in', {
    method: 'POST',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !('attendance' in response)) {
    throw new Error('The server returned invalid attendance data.');
  }
  return parseAttendance(response.attendance);
}

export async function listTrainers(accessToken: string, branchId?: string) {
  const response = await apiRequest(`/trainers${branchQuery(branchId)}`, { accessToken });
  if (!isRecord(response) || !Array.isArray(response.trainers)) {
    throw new Error('The server returned an invalid trainer list.');
  }
  return response.trainers.map(parseTrainer);
}

export async function createTrainer(
  accessToken: string,
  input: { branchId?: string; name: string; phone?: string; specialty?: string },
) {
  const response = await apiRequest('/trainers', {
    method: 'POST',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !('trainer' in response)) {
    throw new Error('The server returned invalid trainer data.');
  }
  return parseTrainer(response.trainer);
}

export async function assignMemberToTrainer(
  accessToken: string,
  trainerId: string,
  memberId: string,
) {
  const response = await apiRequest(`/trainers/${encodeURIComponent(trainerId)}/assign`, {
    method: 'POST',
    accessToken,
    body: { memberId },
  });
  if (!isRecord(response) || !isRecord(response.assignment)) {
    throw new Error('The server returned invalid trainer assignment data.');
  }
  return {
    trainerId: requiredString(response.assignment, 'trainerId'),
    memberId: requiredString(response.assignment, 'memberId'),
  };
}

export async function archiveTrainer(accessToken: string, trainerId: string) {
  const response = await apiRequest(`/trainers/${encodeURIComponent(trainerId)}/archive`, {
    method: 'POST',
    accessToken,
  });
  if (!isRecord(response) || !('trainer' in response)) {
    throw new Error('The server returned invalid trainer data.');
  }
  return parseTrainer(response.trainer);
}

export async function listExpenses(accessToken: string, branchId?: string) {
  const response = await apiRequest(`/expenses${branchQuery(branchId)}`, { accessToken });
  if (!isRecord(response) || !Array.isArray(response.expenses)) {
    throw new Error('The server returned an invalid expense list.');
  }
  return response.expenses.map(parseExpense);
}

export async function createExpense(
  accessToken: string,
  input: { branchId?: string; category: string; amount: number; description?: string },
) {
  const response = await apiRequest('/expenses', {
    method: 'POST',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !('expense' in response)) {
    throw new Error('The server returned invalid expense data.');
  }
  return parseExpense(response.expense);
}

export async function getOperationsOverview(accessToken: string, branchId?: string) {
  const response = await apiRequest(`/operations-overview${branchQuery(branchId)}`, { accessToken });
  if (!isRecord(response) || !isRecord(response.overview)) {
    throw new Error('The server returned an invalid operations overview.');
  }
  const { checkedInToday, activeTrainers, monthlyExpenses } = response.overview;
  if (
    typeof checkedInToday !== 'number' ||
    typeof activeTrainers !== 'number' ||
    typeof monthlyExpenses !== 'number'
  ) {
    throw new Error('The server returned an invalid operations overview.');
  }
  return { checkedInToday, activeTrainers, monthlyExpenses } satisfies OperationsOverview;
}
