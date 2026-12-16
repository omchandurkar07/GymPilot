process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'gympilot-test-only-secret-with-32-chars';
process.env.SMTP_HOST = 'smtp.example.test';
process.env.EMAIL_FROM = 'no-reply@example.test';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const config = require('../src/config/env');
const Gym = require('../src/models/gym.model');
const SocialIdentity = require('../src/models/social-identity.model');
const User = require('../src/models/user.model');
const emailService = require('../src/services/email.service');
const authService = require('../src/services/auth.service');

test('owner registration accepts basic details and creates an incomplete profile', async (t) => {
  const ownerId = new mongoose.Types.ObjectId();
  const gymId = new mongoose.Types.ObjectId();
  let createdGym;
  let createdUser;

  t.mock.method(User, 'exists', async () => null);
  t.mock.method(Gym, 'create', async (input) => {
    createdGym = { ...input, _id: gymId, gymCode: 'GP-TEST1234' };
    return createdGym;
  });
  t.mock.method(User, 'create', async (input) => {
    createdUser = {
      ...input,
      _id: ownerId,
      refreshTokens: [],
      save: async () => {},
    };
    return createdUser;
  });

  const session = await authService.registerOwner(
    {
      fullName: 'New Owner',
      email: 'new-owner@example.test',
      phone: '+919876543210',
      password: 'StrongPass1',
    },
    'test-agent',
  );

  assert.equal(createdGym.name, "New Owner's Gym");
  assert.equal(createdGym.address.postalCode, '000000');
  assert.equal(createdUser.profileCompleted, false);
  assert.equal(session.user.profileCompleted, false);
});

test('owner profile completion updates gym details and marks the profile complete', async (t) => {
  const ownerId = new mongoose.Types.ObjectId();
  const gymId = new mongoose.Types.ObjectId();
  const address = {
    line1: '12 Main Road',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
    country: 'IN',
  };

  t.mock.method(Gym, 'findOneAndUpdate', () => ({
    lean: async () => ({
      _id: gymId,
      name: 'Fit House',
      gymCode: 'GP-TEST1234',
      status: 'active',
      address,
    }),
  }));
  t.mock.method(User, 'findOneAndUpdate', () => ({
    lean: async () => ({
      _id: ownerId,
      fullName: 'New Owner',
      email: 'new-owner@example.test',
      phone: '+919876543210',
      role: 'owner',
      gymId,
      status: 'active',
      profileCompleted: true,
    }),
  }));

  const result = await authService.completeOwnerProfile(
    {
      _id: ownerId,
      role: 'owner',
      gymId,
    },
    { gymName: 'Fit House', address },
  );

  assert.equal(result.user.profileCompleted, true);
  assert.equal(result.gym.name, 'Fit House');
});

test('account profile update persists personal details and a profile photo', async (t) => {
  const ownerId = new mongoose.Types.ObjectId();
  const avatarDataUrl = 'data:image/jpeg;base64,aGVsbG8=';
  let update;

  t.mock.method(User, 'findOneAndUpdate', (_filter, input) => {
    update = input;
    return {
      lean: async () => ({
        _id: ownerId,
        fullName: 'Updated Owner',
        email: 'owner@example.test',
        phone: '+919876543211',
        avatarDataUrl,
        role: 'owner',
        status: 'active',
        profileCompleted: true,
      }),
    };
  });

  test('authenticated profile serialization retains a saved profile photo', () => {
    const avatarDataUrl = 'data:image/jpeg;base64,aGVsbG8=';
    const user = {
      _id: new mongoose.Types.ObjectId(),
      fullName: 'Profile Owner',
      email: 'profile@example.test',
      phone: '+919876543210',
      avatarDataUrl,
      role: 'owner',
      status: 'active',
    };

    assert.equal(authService.serializeUser(user).avatarDataUrl, avatarDataUrl);
  });

  test('authenticated profile serialization preserves incomplete owner state', () => {
    const user = {
      _id: new mongoose.Types.ObjectId(),
      fullName: 'Incomplete Owner',
      email: 'incomplete@example.test',
      phone: '+919876543210',
      role: 'owner',
      status: 'active',
      profileCompleted: false,
    };

    assert.equal(authService.serializeUser(user).profileCompleted, false);
  });

  const result = await authService.updateAccountProfile(
    { _id: ownerId, role: 'owner' },
    {
      fullName: 'Updated Owner',
      phone: '+919876543211',
      avatarDataUrl,
    },
  );

  assert.equal(update.$set.avatarDataUrl, avatarDataUrl);
  assert.equal(result.user.avatarDataUrl, avatarDataUrl);
});

test('refresh rotates the token in one atomic pipeline update', async (t) => {
  const rawToken = 'test-refresh-token';
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const originalToken = {
    tokenHash,
    familyId: 'test-family',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 60_000),
  };
  const user = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Test Owner',
    email: 'owner@example.test',
    phone: '+919876543210',
    role: 'owner',
    gymId: new mongoose.Types.ObjectId(),
    status: 'active',
    refreshTokens: [originalToken],
  };
  let updatedUser;
  let updatePipeline;
  let updateOptions;

  t.mock.method(User, 'findOne', () => ({
    select: async () => user,
  }));
  t.mock.method(User, 'findOneAndUpdate', (_filter, update, options) => {
    updatePipeline = update;
    updateOptions = options;
    const newToken = update[0].$set.refreshTokens.$concatArrays[1][0];
    updatedUser = {
      ...user,
      refreshTokens: [
        { ...originalToken, revokedAt: new Date() },
        newToken,
      ],
    };
    return { select: async () => updatedUser };
  });

  const session = await authService.refreshSession(rawToken);

  assert.equal(session.user.id, user._id.toString());
  assert.notEqual(session.refreshToken, rawToken);
  assert.equal(updateOptions.updatePipeline, true);
  assert.ok(Array.isArray(updatePipeline));
  assert.ok(updatedUser.refreshTokens[0].revokedAt instanceof Date);
  assert.equal(
    updatedUser.refreshTokens[1].tokenHash,
    createHash('sha256').update(session.refreshToken).digest('hex'),
  );
});

test('password reset can initialize a password for a social-only account', async (t) => {
  const user = {
    email: 'social@example.test',
    passwordHash: undefined,
    save: async () => {},
  };
  let deliveredToken;

  t.mock.method(User, 'findOne', () => ({
    select: async () => user,
  }));
  t.mock.method(emailService, 'sendPasswordResetEmail', async (_email, token) => {
    deliveredToken = token;
  });

  await authService.requestPasswordReset(user.email);

  assert.equal(typeof deliveredToken, 'string');
  assert.notEqual(user.passwordResetTokenHash, deliveredToken);
  assert.equal(
    user.passwordResetTokenHash,
    createHash('sha256').update(deliveredToken).digest('hex'),
  );
  assert.ok(user.passwordResetExpiresAt instanceof Date);
});

test('a new verified Google identity receives a role-selection ticket, not a GymPilot session', async (t) => {
  t.mock.method(SocialIdentity, 'findOne', () => ({
    populate: async () => null,
  }));
  t.mock.method(User, 'findOne', () => ({
    select: async () => null,
  }));

  const result = await authService.signInWithSocialIdentity(
    {
      provider: 'google',
      providerId: 'new-google-subject',
      email: 'new-google@example.test',
      emailVerified: true,
      fullName: 'New Google User',
    },
    'test-agent',
  );
  const ticket = jwt.verify(result.registrationToken, config.jwtAccessSecret, {
    audience: 'social-registration',
  });

  assert.equal(result.profile.provider, 'google');
  assert.equal(result.profile.email, 'new-google@example.test');
  assert.equal(ticket.provider, 'google');
  assert.equal(ticket.providerId, 'new-google-subject');
  assert.equal('role' in ticket, false);
  assert.equal('accessToken' in result, false);
});

test('a verified Google identity linked by email keeps the existing owner role', async (t) => {
  const owner = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Existing Owner',
    email: 'owner@example.test',
    phone: '+919876543210',
    role: 'owner',
    status: 'active',
    gymId: new mongoose.Types.ObjectId(),
    refreshTokens: [],
    save: async () => {},
  };
  t.mock.method(SocialIdentity, 'findOne', () => ({
    populate: async () => null,
  }));
  t.mock.method(User, 'findOne', () => ({
    select: async () => owner,
  }));
  t.mock.method(SocialIdentity, 'create', async () => ({
    _id: new mongoose.Types.ObjectId(),
  }));

  const session = await authService.signInWithSocialIdentity(
    {
      provider: 'google',
      providerId: 'existing-owner-google-subject',
      email: owner.email,
      emailVerified: true,
      fullName: 'Google Owner Name',
    },
    'test-agent',
  );

  assert.equal(session.user.role, 'owner');
  assert.equal(session.user.status, 'active');
  assert.equal(session.user.gymId, owner.gymId.toString());
});

test('a verified Google identity linked to a pending manager stays unscoped', async (t) => {
  const manager = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Pending Manager',
    email: 'manager@example.test',
    phone: '+919876543210',
    role: 'manager',
    status: 'pending',
    refreshTokens: [],
    save: async () => {},
  };
  t.mock.method(SocialIdentity, 'findOne', () => ({
    populate: async () => null,
  }));
  t.mock.method(User, 'findOne', () => ({
    select: async () => manager,
  }));
  t.mock.method(SocialIdentity, 'create', async () => ({
    _id: new mongoose.Types.ObjectId(),
  }));

  const session = await authService.signInWithSocialIdentity(
    {
      provider: 'google',
      providerId: 'pending-manager-google-subject',
      email: manager.email,
      emailVerified: true,
      fullName: 'Google Manager Name',
    },
    'test-agent',
  );

  assert.equal(session.user.role, 'manager');
  assert.equal(session.user.status, 'pending');
  assert.equal(session.user.gymId, undefined);
  assert.equal(session.user.branchId, undefined);
});
