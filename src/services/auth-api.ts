import { apiRequest } from '@/services/api-client';

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'owner' | 'manager';
  gymId?: string;
  branchId?: string;
  status: string;
  profileCompleted: boolean;
  avatarDataUrl?: string;
};

export type AuthSession = {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
};

export type SocialProvider = 'google' | 'facebook' | 'x';

export type SocialRegistrationProfile = {
  registrationToken: string;
  provider: SocialProvider;
  fullName: string;
  email: string | null;
  emailVerified: boolean;
};

export type SocialRegistrationDetails =
  | {
      role: 'owner';
      fullName: string;
      email: string;
      phone: string;
      gymName: string;
      address: NonNullable<OwnerRegistration['address']>;
    }
  | {
      role: 'manager';
      fullName: string;
      email: string;
      phone: string;
      gymName: string;
      requestedBranch: string;
    };

export type SocialRegistrationInput = SocialRegistrationDetails & {
  registrationToken: string;
};

export type OwnerRegistration = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  gymName?: string;
  address?: {
    line1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
};

export type ManagerRegistration = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  gymName: string;
  requestedBranch: string;
};

export type AssignedBranch = {
  id: string;
  name: string;
  address: {
    line1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  phone?: string;
  timezone: string;
};

export type AccountProfile = {
  user: AuthUser;
  gym: {
    id: string;
    name: string;
    gymCode: string;
    status: string;
    address: NonNullable<OwnerRegistration['address']>;
  } | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseUser(value: unknown): AuthUser {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.fullName !== 'string' ||
    typeof value.email !== 'string' ||
    typeof value.phone !== 'string' ||
    (value.role !== 'owner' && value.role !== 'manager') ||
    typeof value.status !== 'string'
  ) {
    throw new Error('The server returned an invalid account response.');
  }

  return {
    id: value.id,
    fullName: value.fullName,
    email: value.email,
    phone: value.phone,
    role: value.role,
    status: value.status,
    profileCompleted: value.profileCompleted !== false,
    ...(typeof value.avatarDataUrl === 'string'
      ? { avatarDataUrl: value.avatarDataUrl }
      : {}),
    ...(typeof value.gymId === 'string' ? { gymId: value.gymId } : {}),
    ...(typeof value.branchId === 'string' ? { branchId: value.branchId } : {}),
  };
}

function parseSession(value: unknown): AuthSession {
  if (!isRecord(value) || !isRecord(value.user)) {
    throw new Error('The server returned an invalid authentication response.');
  }

  const { user, accessToken, refreshToken } = value;
  if (typeof accessToken !== 'string' || typeof refreshToken !== 'string') {
    throw new Error('The server returned an invalid authentication response.');
  }

  return {
    user: parseUser(user),
    accessToken,
    refreshToken,
  };
}

function parseSocialRegistrationProfile(value: unknown): SocialRegistrationProfile | null {
  if (
    !isRecord(value) ||
    !isRecord(value.profile) ||
    typeof value.registrationToken !== 'string' ||
    (value.profile.provider !== 'google' &&
      value.profile.provider !== 'facebook' &&
      value.profile.provider !== 'x') ||
    typeof value.profile.fullName !== 'string' ||
    (typeof value.profile.email !== 'string' && value.profile.email !== null) ||
    typeof value.profile.emailVerified !== 'boolean'
  ) {
    return null;
  }

  return {
    registrationToken: value.registrationToken,
    provider: value.profile.provider,
    fullName: value.profile.fullName,
    email: value.profile.email,
    emailVerified: value.profile.emailVerified,
  };
}

export async function getCurrentUser(accessToken: string) {
  const response = await apiRequest('/auth/me', { accessToken });
  if (!isRecord(response) || !('user' in response)) {
    throw new Error('The server returned an invalid account response.');
  }
  return parseUser(response.user);
}

export async function getAccountProfile(accessToken: string): Promise<AccountProfile> {
  const response = await apiRequest('/auth/me', { accessToken });
  if (!isRecord(response) || !isRecord(response.user)) {
    throw new Error('The server returned an invalid profile response.');
  }

  let gym: AccountProfile['gym'] = null;
  if (response.gym !== null && response.gym !== undefined) {
    if (!isRecord(response.gym) || !isRecord(response.gym.address)) {
      throw new Error('The server returned an invalid gym profile.');
    }
    const address = response.gym.address;
    if (
      typeof response.gym.id !== 'string' ||
      typeof response.gym.name !== 'string' ||
      typeof response.gym.gymCode !== 'string' ||
      typeof response.gym.status !== 'string' ||
      typeof address.line1 !== 'string' ||
      typeof address.city !== 'string' ||
      typeof address.state !== 'string' ||
      typeof address.postalCode !== 'string' ||
      typeof address.country !== 'string'
    ) {
      throw new Error('The server returned an invalid gym profile.');
    }
    gym = {
      id: response.gym.id,
      name: response.gym.name,
      gymCode: response.gym.gymCode,
      status: response.gym.status,
      address: {
        line1: address.line1,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
      },
    };
  }

  return { user: parseUser(response.user), gym };
}

export async function getAssignedBranch(accessToken: string): Promise<AssignedBranch> {
  const response = await apiRequest('/manager/assigned-branch', { accessToken });
  if (!isRecord(response) || !isRecord(response.branch)) {
    throw new Error('The server returned an invalid branch response.');
  }

  const { branch } = response;
  const address = branch.address;
  if (!isRecord(address)) throw new Error('The server returned an invalid branch response.');
  if (
    typeof branch.id !== 'string' ||
    typeof branch.name !== 'string' ||
    typeof address.line1 !== 'string' ||
    typeof address.city !== 'string' ||
    typeof address.state !== 'string' ||
    typeof address.postalCode !== 'string' ||
    typeof address.country !== 'string' ||
    typeof branch.timezone !== 'string'
  ) {
    throw new Error('The server returned an invalid branch response.');
  }

  return {
    id: branch.id,
    name: branch.name,
    address: {
      line1: address.line1,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
    },
    timezone: branch.timezone,
    ...(typeof branch.phone === 'string' ? { phone: branch.phone } : {}),
  };
}

export async function requestPasswordReset(email: string) {
  await apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

export async function resetPassword(email: string, token: string, password: string) {
  await apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { email, token, password },
  });
}

export async function login(email: string, password: string) {
  return parseSession(
    await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  );
}

export async function signInWithSocialAuthorization(
  provider: SocialProvider,
  authorization: {
    clientId: string;
    code: string;
    codeVerifier: string;
    redirectUri: string;
  },
): Promise<AuthSession | SocialRegistrationProfile> {
  const response = await apiRequest(`/auth/social/${provider}`, {
    method: 'POST',
    body: authorization,
  });
  return parseSocialRegistrationProfile(response) ?? parseSession(response);
}

export async function signInWithGoogleIdToken(idToken: string) {
  const response = await apiRequest('/auth/google', {
    method: 'POST',
    body: { idToken },
  });
  const registrationProfile = parseSocialRegistrationProfile(response);
  if (registrationProfile) {
    if (registrationProfile.provider !== 'google') {
      throw new Error('The server returned an invalid Google registration response.');
    }
    return registrationProfile;
  }
  return parseSession(response);
}

export async function completeSocialRegistration(input: SocialRegistrationInput) {
  return parseSession(
    await apiRequest('/auth/social/register', {
      method: 'POST',
      body: input,
    }),
  );
}

export async function registerOwner(input: OwnerRegistration) {
  return parseSession(
    await apiRequest('/auth/register/owner', {
      method: 'POST',
      body: input,
    }),
  );
}

export async function completeOwnerProfile(
  accessToken: string,
  input: {
    gymName: string;
    address: NonNullable<OwnerRegistration['address']>;
  },
) {
  const response = await apiRequest('/auth/profile', {
    method: 'PATCH',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !isRecord(response.user)) {
    throw new Error('The server returned an invalid profile response.');
  }
  return parseUser(response.user);
}

export async function updateAccountProfile(
  accessToken: string,
  input: {
    fullName?: string;
    phone?: string;
    avatarDataUrl?: string | null;
  },
) {
  const response = await apiRequest('/auth/account', {
    method: 'PATCH',
    accessToken,
    body: input,
  });
  if (!isRecord(response) || !isRecord(response.user)) {
    throw new Error('The server returned an invalid account response.');
  }
  return parseUser(response.user);
}

export async function registerManager(input: ManagerRegistration) {
  return parseSession(
    await apiRequest('/auth/register/manager', {
      method: 'POST',
      body: input,
    }),
  );
}

export async function refreshSession(refreshToken: string) {
  return parseSession(
    await apiRequest('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
    }),
  );
}

export async function logout(refreshToken: string) {
  await apiRequest('/auth/logout', {
    method: 'POST',
    body: { refreshToken },
  });
}
