import { apiRequest } from '@/services/api-client';

export type MembershipStatus = 'none' | 'upcoming' | 'active' | 'expired';

export type MembershipPlan = {
  id: string;
  branchId: string;
  branchName?: string;
  name: string;
  planType: string;
  duration: {
    unit: 'month' | 'day';
    value: number;
  };
  price: number;
  description?: string;
  status: 'active' | 'archived';
};

export type PlanType = 'monthly' | 'quarterly' | 'half_yearly' | 'yearly' | 'custom';

export type CreatePlanInput = {
  branchId: string;
  name: string;
  planType: PlanType;
  duration: {
    unit: 'month' | 'day';
    value: number;
  };
  price: number;
  description?: string;
};

export type Member = {
  id: string;
  branchId: string;
  branchName?: string;
  fullName: string;
  phone: string;
  email?: string;
  gender: 'male' | 'female' | 'other' | 'undisclosed';
  age?: number;
  address?: string;
  joiningDate: string;
  status: 'active' | 'inactive' | 'archived';
  assignedTrainerId?: string;
  whatsappOptIn: 'opted_in' | 'opted_out' | 'unknown';
  membershipStatus: MembershipStatus;
  currentMembership: {
    id: string;
    planName: string;
    endDate: string;
    daysRemaining: number;
    amountDue: number;
    paymentStatus: 'unpaid' | 'partial' | 'paid';
  } | null;
};

export type CreateMemberInput = {
  branchId: string;
  fullName: string;
  phone: string;
  email?: string;
  gender: 'male' | 'female' | 'other' | 'undisclosed';
  age?: number;
  address?: string;
  membership?: {
    planId: string;
    amountPaid: number;
    paymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer';
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function requiredString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (typeof value !== 'string') throw new Error('The server returned incomplete member data.');
  return value;
}

function parsePlan(value: unknown): MembershipPlan {
  if (!isRecord(value) || !isRecord(value.duration)) {
    throw new Error('The server returned an invalid membership plan.');
  }
  const unit = value.duration.unit;
  const durationValue = value.duration.value;
  if (
    (unit !== 'month' && unit !== 'day') ||
    typeof durationValue !== 'number' ||
    typeof value.price !== 'number'
  ) {
    throw new Error('The server returned an invalid membership plan.');
  }
  return {
    id: requiredString(value, 'id'),
    branchId: requiredString(value, 'branchId'),
    ...(typeof value.branchName === 'string' ? { branchName: value.branchName } : {}),
    name: requiredString(value, 'name'),
    planType: requiredString(value, 'planType'),
    duration: { unit, value: durationValue },
    price: value.price,
    ...(typeof value.description === 'string' ? { description: value.description } : {}),
    status: value.status === 'archived' ? 'archived' : 'active',
  };
}

function parseMember(value: unknown): Member {
  if (!isRecord(value)) throw new Error('The server returned an invalid member response.');
  const membership = value.currentMembership;
  let currentMembership: Member['currentMembership'] = null;
  if (membership !== null && membership !== undefined) {
    if (
      !isRecord(membership) ||
      typeof membership.id !== 'string' ||
      typeof membership.planName !== 'string' ||
      typeof membership.endDate !== 'string' ||
      typeof membership.daysRemaining !== 'number' ||
      typeof membership.amountDue !== 'number'
    ) {
      throw new Error('The server returned an invalid membership response.');
    }
    currentMembership = {
      id: membership.id,
      planName: membership.planName,
      endDate: membership.endDate,
      daysRemaining: membership.daysRemaining,
      amountDue: membership.amountDue,
      paymentStatus:
        membership.paymentStatus === 'paid' || membership.paymentStatus === 'partial'
          ? membership.paymentStatus
          : 'unpaid',
    };
  }

  const membershipStatus = value.membershipStatus;
  return {
    id: requiredString(value, 'id'),
    branchId: requiredString(value, 'branchId'),
    ...(typeof value.branchName === 'string' ? { branchName: value.branchName } : {}),
    fullName: requiredString(value, 'fullName'),
    phone: requiredString(value, 'phone'),
    ...(typeof value.email === 'string' ? { email: value.email } : {}),
    gender:
      value.gender === 'male' || value.gender === 'female' || value.gender === 'other'
        ? value.gender
        : 'undisclosed',
    ...(typeof value.age === 'number' ? { age: value.age } : {}),
    ...(typeof value.address === 'string' ? { address: value.address } : {}),
    joiningDate: requiredString(value, 'joiningDate'),
    status:
      value.status === 'inactive' || value.status === 'archived' ? value.status : 'active',
    ...(typeof value.assignedTrainerId === 'string'
      ? { assignedTrainerId: value.assignedTrainerId }
      : {}),
    whatsappOptIn:
      value.whatsappOptIn === 'opted_in' || value.whatsappOptIn === 'opted_out'
        ? value.whatsappOptIn
        : 'unknown',
    membershipStatus:
      membershipStatus === 'upcoming' ||
      membershipStatus === 'active' ||
      membershipStatus === 'expired'
        ? membershipStatus
        : 'none',
    currentMembership,
  };
}

export async function listMembershipPlans(
  accessToken: string,
  branchId?: string,
  status?: 'active' | 'archived',
) {
  const params = new URLSearchParams();
  if (branchId) params.set('branchId', branchId);
  if (status) params.set('status', status);
  const query = params.size > 0 ? `?${params.toString()}` : '';
  const response = await apiRequest(`/plans${query}`, { accessToken });
  if (!isRecord(response) || !Array.isArray(response.plans)) {
    throw new Error('The server returned an invalid plan list.');
  }
  return response.plans.map(parsePlan);
}

export async function listMembers(
  accessToken: string,
  filters: { branchId?: string; query?: string; membershipStatus?: MembershipStatus } = {},
) {
  const params = new URLSearchParams();
  if (filters.branchId) params.set('branchId', filters.branchId);
  if (filters.query) params.set('q', filters.query);
  if (filters.membershipStatus) params.set('membershipStatus', filters.membershipStatus);
  const suffix = params.size > 0 ? `?${params.toString()}` : '';
  const response = await apiRequest(`/members${suffix}`, { accessToken });
  if (!isRecord(response) || !Array.isArray(response.members)) {
    throw new Error('The server returned an invalid member list.');
  }
  return response.members.map(parseMember);
}

export async function createMember(accessToken: string, input: CreateMemberInput) {
  const response = await apiRequest('/members', {
    method: 'POST',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !('member' in response)) {
    throw new Error('The server returned an invalid member response.');
  }
  return parseMember(response.member);
}

export async function createMembershipPlan(accessToken: string, input: CreatePlanInput) {
  const response = await apiRequest('/plans', {
    method: 'POST',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !('plan' in response)) {
    throw new Error('The server returned an invalid plan response.');
  }
  return parsePlan(response.plan);
}

export async function updateMembershipPlan(
  accessToken: string,
  planId: string,
  input: Partial<Omit<CreatePlanInput, 'branchId'>> & { status?: 'active' | 'archived' },
) {
  const response = await apiRequest(`/plans/${encodeURIComponent(planId)}`, {
    method: 'PATCH',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !('plan' in response)) {
    throw new Error('The server returned an invalid plan response.');
  }
  return parsePlan(response.plan);
}

export async function recordMembershipPayment(
  accessToken: string,
  membershipId: string,
  input: { amount: number; paymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' },
) {
  const response = await apiRequest(
    `/memberships/${encodeURIComponent(membershipId)}/payments`,
    {
      method: 'POST',
      accessToken,
      body: input,
    },
  );
  if (!isRecord(response) || !('member' in response)) {
    throw new Error('The server returned an invalid payment response.');
  }
  return parseMember(response.member);
}

export async function updateMemberStatus(
  accessToken: string,
  memberId: string,
  status: 'active' | 'inactive',
) {
  const response = await apiRequest(`/members/${encodeURIComponent(memberId)}`, {
    method: 'PATCH',
    accessToken,
    body: { status },
  });
  if (!isRecord(response) || !('member' in response)) {
    throw new Error('The server returned an invalid member response.');
  }
  return parseMember(response.member);
}

export async function setMemberWhatsappOptIn(
  accessToken: string,
  memberId: string,
  whatsappOptIn: 'opted_in' | 'opted_out',
) {
  const response = await apiRequest(`/members/${encodeURIComponent(memberId)}`, {
    method: 'PATCH',
    accessToken,
    body: { whatsappOptIn },
  });
  if (!isRecord(response) || !('member' in response)) {
    throw new Error('The server returned an invalid member response.');
  }
  return parseMember(response.member);
}
