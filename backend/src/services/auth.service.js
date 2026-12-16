const bcrypt = require('bcryptjs');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const config = require('../config/env');
const Branch = require('../models/branch.model');
const Gym = require('../models/gym.model');
const ManagerInvitation = require('../models/manager-invitation.model');
const SocialIdentity = require('../models/social-identity.model');
const User = require('../models/user.model');
const emailService = require('./email.service');
const { ApiError } = require('../utils/api-error');

const PASSWORD_HASH_ROUNDS = 12;
const MAX_ACTIVE_REFRESH_TOKENS = 10;
const LOGIN_ATTEMPTS_BEFORE_LOCK = 5;
const LOGIN_LOCK_DURATION_MS = 15 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;

function hashRefreshToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function serializeUser(user) {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    ...(user.avatarDataUrl ? { avatarDataUrl: user.avatarDataUrl } : {}),
    role: user.role,
    status: user.status,
    profileCompleted: user.profileCompleted !== false,
    ...(user.status === 'active'
      ? {
          ...(user.gymId ? { gymId: user.gymId.toString() } : {}),
          ...(user.branchId ? { branchId: user.branchId.toString() } : {}),
        }
      : {}),
  };
}

function issueAccessToken(user) {
  return jwt.sign(
    {
      role: user.role,
      gymId: user.gymId?.toString(),
      branchId: user.branchId?.toString(),
    },
    config.jwtAccessSecret,
    {
      subject: user._id.toString(),
      jwtid: randomUUID(),
      expiresIn: config.accessTokenTtl,
    },
  );
}

async function createSession(user, deviceInfo) {
  const now = new Date();
  const refreshToken = randomBytes(32).toString('base64url');
  const activeTokens = user.refreshTokens.filter(
    (token) => !token.revokedAt && token.expiresAt > now,
  );

  if (activeTokens.length >= MAX_ACTIVE_REFRESH_TOKENS) {
    activeTokens.shift().revokedAt = now;
  }

  user.refreshTokens = [
    ...activeTokens,
    {
      tokenHash: hashRefreshToken(refreshToken),
      familyId: randomUUID(),
      deviceInfo: deviceInfo?.slice(0, 200),
      createdAt: now,
      expiresAt: new Date(now.getTime() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
    },
  ];
  user.lastLoginAt = now;
  user.failedLoginCount = 0;
  user.lockedUntil = undefined;
  await user.save();

  return {
    user: serializeUser(user),
    accessToken: issueAccessToken(user),
    refreshToken,
  };
}

function throwInvalidCredentials() {
  throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
}

async function registerOwner(input, deviceInfo, socialIdentity) {
  const existingUser = await User.exists({ email: input.email });
  if (existingUser) {
    throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  }

  const ownerId = new mongoose.Types.ObjectId();
  const passwordHash = input.password
    ? await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS)
    : undefined;
  const gymCode = `GP-${randomBytes(4).toString('hex').toUpperCase()}`;
  const profileCompleted = Boolean(input.gymName && input.address);
  let gym;
  let owner;
  let createdSocialIdentity;

  try {
    gym = await Gym.create({
      name: input.gymName ?? `${input.fullName}'s Gym`,
      ownerId,
      gymCode,
      address: input.address ?? {
        line1: 'Profile completion pending',
        city: 'Pending',
        state: 'Pending',
        postalCode: '000000',
        country: 'IN',
      },
    });

    owner = await User.create({
      _id: ownerId,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      ...(passwordHash ? { passwordHash } : {}),
      role: 'owner',
      gymId: gym._id,
      status: 'active',
      profileCompleted,
    });

    createdSocialIdentity = await addSocialIdentity(socialIdentity, owner);
    const session = await createSession(owner, deviceInfo);
    return {
      ...session,
      gym: {
        id: gym._id.toString(),
        name: gym.name,
        gymCode: gym.gymCode,
      },
    };
  } catch (error) {
    if (createdSocialIdentity) {
      await SocialIdentity.deleteOne({ _id: createdSocialIdentity._id });
    }

    if (owner) {
      await User.deleteOne({ _id: owner._id });
    }
    if (gym) {
      await Gym.deleteOne({ _id: gym._id });
    }
    if (error?.code === 11000 && error.keyPattern?.email) {
      throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
    }
    throw error;
  }
}

async function completeOwnerProfile(authUser, input) {
  if (authUser.role !== 'owner' || !authUser.gymId) {
    throw new ApiError(403, 'OWNER_REQUIRED', 'Only an owner can complete the gym profile.');
  }

  const gym = await Gym.findOneAndUpdate(
    { _id: authUser.gymId, ownerId: authUser._id },
    {
      $set: {
        name: input.gymName,
        address: input.address,
      },
    },
    { returnDocument: 'after' },
  ).lean();
  if (!gym) {
    throw new ApiError(404, 'GYM_NOT_FOUND', 'Your gym profile was not found.');
  }

  const user = await User.findOneAndUpdate(
    { _id: authUser._id, role: 'owner' },
    { $set: { profileCompleted: true } },
    { returnDocument: 'after' },
  ).lean();
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'Your account was not found.');
  }

  return {
    user: serializeUser(user),
    gym: {
      id: gym._id.toString(),
      name: gym.name,
      gymCode: gym.gymCode,
      status: gym.status,
    },
  };
}

async function updateAccountProfile(authUser, input) {
  const setFields = {};
  const unsetFields = {};
  if (input.fullName !== undefined) setFields.fullName = input.fullName;
  if (input.phone !== undefined) setFields.phone = input.phone;
  if (input.avatarDataUrl !== undefined) {
    if (input.avatarDataUrl) {
      setFields.avatarDataUrl = input.avatarDataUrl;
    } else {
      unsetFields.avatarDataUrl = 1;
    }
  }

  const update = {
    ...(Object.keys(setFields).length ? { $set: setFields } : {}),
    ...(Object.keys(unsetFields).length ? { $unset: unsetFields } : {}),
  };
  const user = await User.findOneAndUpdate(
    { _id: authUser._id },
    update,
    { returnDocument: 'after' },
  ).lean();
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'Your account was not found.');
  }
  return { user: serializeUser(user) };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function registerManager(input, deviceInfo, socialIdentity) {
  const existingUser = await User.exists({ email: input.email });
  if (existingUser) {
    throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  }

  const gyms = await Gym.find({
    name: new RegExp(`^${escapeRegex(input.gymName)}$`, 'i'),
    status: 'active',
  })
    .select('_id')
    .limit(2)
    .lean();
  if (gyms.length === 0) {
    throw new ApiError(404, 'GYM_NOT_FOUND', 'No active gym matches that business name.');
  }
  if (gyms.length > 1) {
    throw new ApiError(
      409,
      'GYM_NAME_AMBIGUOUS',
      'More than one gym uses that name. Ask the owner for the exact registered business name.',
    );
  }

  const gymId = gyms[0]._id;
  const branch = await Branch.findOne({
    gymId,
    nameLower: input.requestedBranch.toLowerCase(),
    status: 'active',
  }).select('_id managerId');
  if (!branch) {
    throw new ApiError(404, 'BRANCH_NOT_FOUND', 'That active branch was not found for this gym.');
  }
  if (branch.managerId) {
    throw new ApiError(409, 'BRANCH_MANAGER_ASSIGNED', 'That branch already has a primary manager.');
  }

  const managerId = new mongoose.Types.ObjectId();
  const passwordHash = input.password
    ? await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS)
    : undefined;
  let manager;
  let invitation;
  let createdSocialIdentity;
  try {
    manager = await User.create({
      _id: managerId,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      ...(passwordHash ? { passwordHash } : {}),
      role: 'manager',
      status: 'pending',
    });
    invitation = await ManagerInvitation.create({
      gymId,
      branchId: branch._id,
      type: 'request',
      userId: managerId,
      status: 'pending',
    });
    createdSocialIdentity = await addSocialIdentity(socialIdentity, manager);
    return {
      ...(await createSession(manager, deviceInfo)),
      accessRequest: {
        id: invitation._id.toString(),
        status: invitation.status,
      },
    };
  } catch (error) {
    if (createdSocialIdentity) {
      await SocialIdentity.deleteOne({ _id: createdSocialIdentity._id });
    }
    if (invitation) await ManagerInvitation.deleteOne({ _id: invitation._id });
    if (manager) await User.deleteOne({ _id: manager._id });
    throw error;
  }
}

function canAuthenticate(user) {
  return user.status === 'active' || (user.role === 'manager' && user.status === 'pending');
}

async function login(input, deviceInfo) {
  const user = await User.findOne({ email: input.email }).select(
    '+passwordHash +refreshTokens +failedLoginCount +lockedUntil',
  );
  if (!user || !user.passwordHash) {
    throwInvalidCredentials();
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    throw new ApiError(423, 'ACCOUNT_LOCKED', 'Too many attempts. Try again in 15 minutes.');
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordMatches) {
    const failedLoginCount = user.failedLoginCount + 1;
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          failedLoginCount,
          ...(failedLoginCount >= LOGIN_ATTEMPTS_BEFORE_LOCK
            ? { lockedUntil: new Date(now.getTime() + LOGIN_LOCK_DURATION_MS) }
            : {}),
        },
      },
    );
    throwInvalidCredentials();
  }

  if (!canAuthenticate(user)) {
    throw new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not active.');
  }

  return createSession(user, deviceInfo);
}

async function requestPasswordReset(email) {
  if (!config.emailConfigured) {
    throw new ApiError(
      503,
      'EMAIL_NOT_CONFIGURED',
      'Password recovery is not available until the backend email service is configured.',
    );
  }

  const user = await User.findOne({ email, status: 'active' }).select(
    '+passwordHash +passwordResetTokenHash +passwordResetExpiresAt',
  );
  if (!user) return;

  const token = randomBytes(32).toString('base64url');
  user.passwordResetTokenHash = hashRefreshToken(token);
  user.passwordResetExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
  await user.save();

  try {
    await emailService.sendPasswordResetEmail(user.email, token);
  } catch {
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    throw new ApiError(
      503,
      'EMAIL_DELIVERY_FAILED',
      'The reset email could not be sent. Please try again later.',
    );
  }
}

async function resetPassword(input) {
  const user = await User.findOne({
    email: input.email,
    status: 'active',
    passwordResetTokenHash: hashRefreshToken(input.token),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt +refreshTokens');

  if (!user) {
    throw new ApiError(400, 'INVALID_RESET_TOKEN', 'The reset code is invalid or has expired.');
  }

  user.passwordHash = await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.failedLoginCount = 0;
  user.lockedUntil = undefined;
  const now = new Date();
  user.refreshTokens.forEach((refreshToken) => {
    if (!refreshToken.revokedAt) refreshToken.revokedAt = now;
  });
  await user.save();
}

async function revokeRefreshFamily(userId, familyId, revokedAt) {
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        'refreshTokens.$[token].revokedAt': revokedAt,
      },
    },
    {
      arrayFilters: [
        {
          'token.familyId': familyId,
          'token.revokedAt': { $exists: false },
        },
      ],
    },
  );
}

async function refreshSession(rawToken) {
  const tokenHash = hashRefreshToken(rawToken);
  const user = await User.findOne({ 'refreshTokens.tokenHash': tokenHash }).select(
    '+refreshTokens',
  );
  if (!user) {
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Your session has expired. Sign in again.');
  }

  const currentToken = user.refreshTokens.find((token) => token.tokenHash === tokenHash);
  const now = new Date();
  if (currentToken.revokedAt) {
    await revokeRefreshFamily(user._id, currentToken.familyId, now);
    throw new ApiError(401, 'REFRESH_TOKEN_REUSED', 'Your session was revoked. Sign in again.');
  }
  if (currentToken.expiresAt <= now) {
    await revokeRefreshFamily(user._id, currentToken.familyId, now);
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Your session has expired. Sign in again.');
  }
  if (!canAuthenticate(user)) {
    await revokeRefreshFamily(user._id, currentToken.familyId, now);
    throw new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not active.');
  }

  const nextToken = randomBytes(32).toString('base64url');
  const nextTokenRecord = {
    tokenHash: hashRefreshToken(nextToken),
    familyId: currentToken.familyId,
    deviceInfo: currentToken.deviceInfo,
    createdAt: now,
    expiresAt: new Date(now.getTime() + config.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
  };
  const updatedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      refreshTokens: {
        $elemMatch: {
          tokenHash,
          familyId: currentToken.familyId,
          expiresAt: { $gt: now },
          revokedAt: { $exists: false },
        },
      },
    },
    [
      {
        $set: {
          refreshTokens: {
            $concatArrays: [
              {
                $map: {
                  input: '$refreshTokens',
                  as: 'token',
                  in: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ['$$token.tokenHash', tokenHash] },
                          { $eq: ['$$token.familyId', currentToken.familyId] },
                        ],
                      },
                      { $mergeObjects: ['$$token', { revokedAt: now }] },
                      '$$token',
                    ],
                  },
                },
              },
              [nextTokenRecord],
            ],
          },
        },
      },
    ],
    { returnDocument: 'after', updatePipeline: true },
  ).select('+refreshTokens');

  if (!updatedUser) {
    await revokeRefreshFamily(user._id, currentToken.familyId, now);
    throw new ApiError(401, 'REFRESH_TOKEN_REUSED', 'Your session was revoked. Sign in again.');
  }

  return {
    user: serializeUser(updatedUser),
    accessToken: issueAccessToken(updatedUser),
    refreshToken: nextToken,
  };
}

async function logout(rawToken) {
  const tokenHash = hashRefreshToken(rawToken);
  await User.updateOne(
    {
      'refreshTokens.tokenHash': tokenHash,
      'refreshTokens.revokedAt': { $exists: false },
    },
    { $set: { 'refreshTokens.$.revokedAt': new Date() } },
  );
}

async function addSocialIdentity(identity, user) {
  if (!identity) return null;
  try {
    return await SocialIdentity.create({
      provider: identity.provider,
      providerId: identity.providerId,
      userId: user._id,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(
        409,
        'SOCIAL_ACCOUNT_ALREADY_LINKED',
        'This social account is already linked to another GymPilot account.',
      );
    }
    throw error;
  }
}

function createSocialRegistrationToken(identity) {
  return jwt.sign(
    {
      purpose: 'social-registration',
      provider: identity.provider,
      providerId: identity.providerId,
      fullName: identity.fullName,
      ...(identity.email ? { email: identity.email } : {}),
      emailVerified: identity.emailVerified,
    },
    config.jwtAccessSecret,
    {
      audience: 'social-registration',
      subject: `${identity.provider}:${identity.providerId}`,
      expiresIn: '10m',
    },
  );
}

async function signInWithSocialIdentity(identity, deviceInfo) {
  const linkedIdentity = await SocialIdentity.findOne({
    provider: identity.provider,
    providerId: identity.providerId,
  }).populate({
    path: 'userId',
    select: '+refreshTokens',
  });

  if (linkedIdentity?.userId) {
    if (!canAuthenticate(linkedIdentity.userId)) {
      throw new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not active.');
    }
    return createSession(linkedIdentity.userId, deviceInfo);
  }

  if (identity.email && identity.emailVerified) {
    const user = await User.findOne({ email: identity.email }).select('+refreshTokens');
    if (user) {
      if (!canAuthenticate(user)) {
        throw new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not active.');
      }
      await addSocialIdentity(identity, user);
      return createSession(user, deviceInfo);
    }
  }

  return {
    registrationToken: createSocialRegistrationToken(identity),
    profile: {
      provider: identity.provider,
      fullName: identity.fullName,
      email: identity.email || null,
      emailVerified: identity.emailVerified,
    },
  };
}

async function completeSocialRegistration(input, deviceInfo) {
  let ticket;
  try {
    ticket = jwt.verify(input.registrationToken, config.jwtAccessSecret, {
      audience: 'social-registration',
    });
  } catch {
    throw new ApiError(
      400,
      'SOCIAL_REGISTRATION_EXPIRED',
      'Your social sign-in has expired. Start again with your provider.',
    );
  }

  if (
    ticket.purpose !== 'social-registration' ||
    !['google', 'facebook', 'x'].includes(ticket.provider) ||
    typeof ticket.providerId !== 'string'
  ) {
    throw new ApiError(400, 'SOCIAL_REGISTRATION_INVALID', 'The social registration could not be verified.');
  }

  if (ticket.emailVerified && input.email !== ticket.email) {
    throw new ApiError(
      400,
      'SOCIAL_EMAIL_MISMATCH',
      'Use the verified email address returned by your identity provider.',
    );
  }

  const identity = {
    provider: ticket.provider,
    providerId: ticket.providerId,
    fullName: input.fullName,
    email: input.email,
    emailVerified: ticket.emailVerified === true,
  };
  const existingIdentity = await SocialIdentity.findOne({
    provider: identity.provider,
    providerId: identity.providerId,
  }).populate({ path: 'userId', select: '+refreshTokens' });
  if (existingIdentity?.userId) {
    if (!canAuthenticate(existingIdentity.userId)) {
      throw new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not active.');
    }
    return createSession(existingIdentity.userId, deviceInfo);
  }

  if (await User.exists({ email: identity.email })) {
    throw new ApiError(
      409,
      'EMAIL_ALREADY_EXISTS',
      'An account with this email already exists. Sign in with that account first.',
    );
  }

  const registration = {
    fullName: input.fullName,
    email: input.email,
    phone: input.phone,
  };

  if (input.role === 'owner') {
    return registerOwner(
      { ...registration, gymName: input.gymName, address: input.address },
      deviceInfo,
      identity,
    );
  }

  return registerManager(
    {
      ...registration,
      gymName: input.gymName,
      requestedBranch: input.requestedBranch,
    },
    deviceInfo,
    identity,
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtAccessSecret);
}

module.exports = {
  login,
  logout,
  registerManager,
  refreshSession,
  registerOwner,
  requestPasswordReset,
  resetPassword,
  serializeUser,
  signInWithSocialIdentity,
  completeSocialRegistration,
  completeOwnerProfile,
  updateAccountProfile,
  verifyAccessToken,
};
