import { apiRequest } from '@/services/api-client';

export type BranchAddress = {
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

export type OwnerBranch = {
  id: string;
  name: string;
  address: BranchAddress;
  phone?: string;
  timezone: string;
  status: string;
  managerName: string | null;
};

export type BranchRegistration = {
  name: string;
  address: BranchAddress;
};

export type ManagerAccessRequest = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  branchId: string;
  branchName: string;
  createdAt: string;
};

export type OwnerReport = {
  period: 'month' | 'year';
  startDate: string;
  endDate: string;
  totals: {
    activeMembers: number;
    newMembers: number;
    memberships: number;
    collected: number;
    due: number;
    expiring: number;
  };
  branches: {
    id: string;
    name: string;
    activeMembers: number;
    newMembers: number;
    memberships: number;
    collected: number;
    due: number;
  }[];
  expiringMembers: {
    id: string;
    name: string;
    planName: string;
    endDate: string;
  }[];
};

export type OwnerSearchResult = {
  id: string;
  name: string;
  subtitle: string;
  branchId?: string;
};

export type OwnerSearchResults = {
  branches: OwnerSearchResult[];
  members: OwnerSearchResult[];
  plans: OwnerSearchResult[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function requiredString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (typeof value !== 'string') throw new Error('The server returned incomplete owner data.');
  return value;
}

function parseBranch(value: unknown): OwnerBranch {
  if (!isRecord(value) || !isRecord(value.address)) {
    throw new Error('The server returned an invalid branch response.');
  }
  const address = value.address;
  return {
    id: requiredString(value, 'id'),
    name: requiredString(value, 'name'),
    address: {
      line1: requiredString(address, 'line1'),
      city: requiredString(address, 'city'),
      state: requiredString(address, 'state'),
      postalCode: requiredString(address, 'postalCode'),
      country: requiredString(address, 'country'),
    },
    timezone: typeof value.timezone === 'string' ? value.timezone : 'Asia/Kolkata',
    status: requiredString(value, 'status'),
    managerName: typeof value.managerName === 'string' ? value.managerName : null,
    ...(typeof value.phone === 'string' ? { phone: value.phone } : {}),
  };
}

function parseRequest(value: unknown): ManagerAccessRequest {
  if (!isRecord(value)) throw new Error('The server returned an invalid manager request.');
  return {
    id: requiredString(value, 'id'),
    userId: requiredString(value, 'userId'),
    fullName: requiredString(value, 'fullName'),
    email: requiredString(value, 'email'),
    phone: requiredString(value, 'phone'),
    branchId: requiredString(value, 'branchId'),
    branchName: requiredString(value, 'branchName'),
    createdAt: requiredString(value, 'createdAt'),
  };
}

export async function listOwnerBranches(accessToken: string) {
  const response = await apiRequest('/owner/branches', { accessToken });
  if (!isRecord(response) || !Array.isArray(response.branches)) {
    throw new Error('The server returned an invalid branch list.');
  }
  return response.branches.map(parseBranch);
}

export async function createOwnerBranch(accessToken: string, input: BranchRegistration) {
  const response = await apiRequest('/owner/branches', {
    method: 'POST',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !('branch' in response)) {
    throw new Error('The server returned an invalid branch response.');
  }
  return parseBranch(response.branch);
}

export async function listManagerRequests(accessToken: string) {
  const response = await apiRequest('/owner/manager-requests', { accessToken });
  if (!isRecord(response) || !Array.isArray(response.requests)) {
    throw new Error('The server returned an invalid manager request list.');
  }
  return response.requests.map(parseRequest);
}

export async function decideManagerRequest(
  accessToken: string,
  requestId: string,
  decision: 'approve' | 'reject',
) {
  await apiRequest(`/owner/manager-requests/${encodeURIComponent(requestId)}`, {
    method: 'POST',
    accessToken,
    body: { decision },
  });
}

export async function getOwnerReport(
  accessToken: string,
  filters: { period: 'month' | 'year'; offset?: number; branchId?: string } = {
    period: 'month',
  },
) {
  const params = new URLSearchParams({ period: filters.period });
  if (filters.offset) params.set('offset', String(filters.offset));
  if (filters.branchId) params.set('branchId', filters.branchId);
  const response = await apiRequest(`/owner/reports?${params.toString()}`, { accessToken });
  if (!isRecord(response) || !isRecord(response.report)) {
    throw new Error('The server returned an invalid report.');
  }
  const report = response.report;
  if (
    !isRecord(report.totals) ||
    !Array.isArray(report.branches) ||
    typeof report.startDate !== 'string' ||
    typeof report.endDate !== 'string'
  ) {
    throw new Error('The server returned an invalid report.');
  }
  if (!Array.isArray(report.expiringMembers)) {
    throw new Error('The server returned an invalid report.');
  }
  const totals = report.totals;
  const numericKeys = [
    'activeMembers',
    'newMembers',
    'memberships',
    'collected',
    'due',
    'expiring',
  ] as const;
  if (numericKeys.some((key) => typeof totals[key] !== 'number')) {
    throw new Error('The server returned an invalid report.');
  }
  const numberFrom = (record: Record<string, unknown>, key: string) => {
    const value = record[key];
    if (typeof value !== 'number') throw new Error('The server returned an invalid report.');
    return value;
  };
  return {
    period: report.period === 'year' ? 'year' : 'month',
    startDate: report.startDate,
    endDate: report.endDate,
    totals: {
      activeMembers: numberFrom(totals, 'activeMembers'),
      newMembers: numberFrom(totals, 'newMembers'),
      memberships: numberFrom(totals, 'memberships'),
      collected: numberFrom(totals, 'collected'),
      due: numberFrom(totals, 'due'),
      expiring: numberFrom(totals, 'expiring'),
    },
    branches: report.branches.map((branch) => {
      if (
        !isRecord(branch) ||
        typeof branch.id !== 'string' ||
        typeof branch.name !== 'string' ||
        numericKeys.slice(0, 5).some((key) => typeof branch[key] !== 'number')
      ) {
        throw new Error('The server returned an invalid branch report.');
      }
      return {
        id: branch.id,
        name: branch.name,
        activeMembers: numberFrom(branch, 'activeMembers'),
        newMembers: numberFrom(branch, 'newMembers'),
        memberships: numberFrom(branch, 'memberships'),
        collected: numberFrom(branch, 'collected'),
        due: numberFrom(branch, 'due'),
      };
    }),
    expiringMembers: report.expiringMembers.map((member) => {
      if (
        !isRecord(member) ||
        typeof member.id !== 'string' ||
        typeof member.name !== 'string' ||
        typeof member.planName !== 'string' ||
        typeof member.endDate !== 'string'
      ) {
        throw new Error('The server returned an invalid expiring member.');
      }
      return {
        id: member.id,
        name: member.name,
        planName: member.planName,
        endDate: member.endDate,
      };
    }),
  } satisfies OwnerReport;
}

export async function searchOwnerGym(accessToken: string, query: string) {
  const response = await apiRequest(`/owner/search?q=${encodeURIComponent(query)}`, {
    accessToken,
  });
  if (
    !isRecord(response) ||
    !Array.isArray(response.branches) ||
    !Array.isArray(response.members) ||
    !Array.isArray(response.plans)
  ) {
    throw new Error('The server returned an invalid search response.');
  }
  function parseResults(value: unknown[]): OwnerSearchResult[] {
    return value.map((item) => {
      if (
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        typeof item.name !== 'string' ||
        typeof item.subtitle !== 'string'
      ) {
        throw new Error('The server returned an invalid search result.');
      }
      return {
        id: item.id,
        name: item.name,
        subtitle: item.subtitle,
        ...(typeof item.branchId === 'string' ? { branchId: item.branchId } : {}),
      };
    });
  }
  return {
    branches: parseResults(response.branches),
    members: parseResults(response.members),
    plans: parseResults(response.plans),
  };
}
