process.env.NODE_ENV = 'test';
if (!process.env.JWT_ACCESS_SECRET) {
  process.env.JWT_ACCESS_SECRET = 'gympilot-test-only-secret-with-32-chars';
}

const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');

const { createApp } = require('../src/app');
const config = require('../src/config/env');
const Branch = require('../src/models/branch.model');
const Member = require('../src/models/member.model');
const Membership = require('../src/models/membership.model');
const MembershipPlan = require('../src/models/membership-plan.model');
const User = require('../src/models/user.model');
const gymOpsService = require('../src/services/gym-ops.service');

const app = createApp();

function signToken(user) {
  return jwt.sign(
    { role: user.role, gymId: user.gymId.toString(), branchId: user.branchId?.toString() },
    config.jwtAccessSecret,
    { subject: user._id.toString(), expiresIn: '15m' },
  );
}

test('calculateEndDate clamps month-end dates and subtracts one inclusive day', () => {
  const jan12 = new Date('2026-01-12T00:00:00.000Z');
  assert.equal(
    gymOpsService.calculateEndDate(jan12, { unit: 'month', value: 3 }).toISOString(),
    '2026-04-11T00:00:00.000Z',
  );

  const jan31 = new Date('2026-01-31T00:00:00.000Z');
  assert.equal(
    gymOpsService.calculateEndDate(jan31, { unit: 'month', value: 1 }).toISOString(),
    '2026-02-27T00:00:00.000Z',
  );

  const febLeap = new Date('2024-01-31T00:00:00.000Z');
  assert.equal(
    gymOpsService.calculateEndDate(febLeap, { unit: 'month', value: 1 }).toISOString(),
    '2024-02-28T00:00:00.000Z',
  );

  assert.equal(
    gymOpsService.calculateEndDate(jan12, { unit: 'day', value: 30 }).toISOString(),
    '2026-02-10T00:00:00.000Z',
  );
});

test('calculateBmi computes BMI rounded to one decimal place', () => {
  assert.equal(gymOpsService.calculateBmi(70, 175), 22.9);
  assert.equal(gymOpsService.calculateBmi(undefined, 175), undefined);
});

test('deriveMembershipStatus and calculateDaysRemaining track active, upcoming, and expired states', () => {
  const ref = new Date('2026-05-10T10:00:00.000Z');
  const active = {
    startDate: new Date('2026-05-01T00:00:00.000Z'),
    endDate: new Date('2026-05-12T00:00:00.000Z'),
    status: 'active',
  };
  assert.equal(gymOpsService.deriveMembershipStatus(active, ref), 'active');
  assert.equal(gymOpsService.calculateDaysRemaining(active, ref), 3);

  const expired = {
    startDate: new Date('2026-04-01T00:00:00.000Z'),
    endDate: new Date('2026-05-08T00:00:00.000Z'),
    status: 'active',
  };
  assert.equal(gymOpsService.deriveMembershipStatus(expired, ref), 'expired');
  assert.equal(gymOpsService.calculateDaysRemaining(expired, ref), -1);

  const upcoming = {
    startDate: new Date('2026-05-15T00:00:00.000Z'),
    endDate: new Date('2026-06-14T00:00:00.000Z'),
    status: 'active',
  };
  assert.equal(gymOpsService.deriveMembershipStatus(upcoming, ref), 'upcoming');
});

test('pending managers cannot access plans or customers', async (t) => {
  const pendingManager = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Pending Manager',
    email: 'pending@example.test',
    phone: '+919876543210',
    role: 'manager',
    gymId: new mongoose.Types.ObjectId(),
    status: 'pending',
  };
  t.mock.method(User, 'findById', () => ({
    select: () => ({ lean: async () => pendingManager }),
  }));

  const response = await request(app)
    .get('/api/v1/plans')
    .set('Authorization', `Bearer ${signToken(pendingManager)}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'STAFF_ACCESS_REQUIRED');
});

test('active manager cannot query or create plans in another branch', async (t) => {
  const gymId = new mongoose.Types.ObjectId();
  const branchA = new mongoose.Types.ObjectId();
  const branchB = new mongoose.Types.ObjectId();
  const manager = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Branch A Manager',
    email: 'manager-a@example.test',
    phone: '+919876543211',
    role: 'manager',
    gymId,
    branchId: branchA,
    status: 'active',
  };
  t.mock.method(User, 'findById', () => ({
    select: () => ({ lean: async () => manager }),
  }));

  const response = await request(app)
    .get(`/api/v1/members?branchId=${branchB.toString()}`)
    .set('Authorization', `Bearer ${signToken(manager)}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'BRANCH_FORBIDDEN');
});

test('POST /api/v1/members validates customer phone and body ranges before touching database', async (t) => {
  const owner = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Owner',
    email: 'owner@example.test',
    phone: '+919876543210',
    role: 'owner',
    gymId: new mongoose.Types.ObjectId(),
    status: 'active',
  };
  t.mock.method(User, 'findById', () => ({
    select: () => ({ lean: async () => owner }),
  }));

  const response = await request(app)
    .post('/api/v1/members')
    .set('Authorization', `Bearer ${signToken(owner)}`)
    .send({
      fullName: 'A',
      phone: '123',
      bodyMetrics: { weightKg: 5 },
    });

  assert.equal(response.status, 422);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.ok(response.body.error.details.length >= 2);
});

test('POST /api/v1/expenses rejects invalid amounts before touching the database', async (t) => {
  const owner = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Owner',
    email: 'owner@example.test',
    phone: '+919876543210',
    role: 'owner',
    gymId: new mongoose.Types.ObjectId(),
    status: 'active',
  };
  t.mock.method(User, 'findById', () => ({
    select: () => ({ lean: async () => owner }),
  }));

  const response = await request(app)
    .post('/api/v1/expenses')
    .set('Authorization', `Bearer ${signToken(owner)}`)
    .send({ category: 'Utilities', amount: -1 });

  assert.equal(response.status, 422);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('active managers cannot list trainers in another branch', async (t) => {
  const manager = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Branch Manager',
    email: 'manager@example.test',
    phone: '+919876543211',
    role: 'manager',
    gymId: new mongoose.Types.ObjectId(),
    branchId: new mongoose.Types.ObjectId(),
    status: 'active',
  };
  t.mock.method(User, 'findById', () => ({
    select: () => ({ lean: async () => manager }),
  }));

  const otherBranchId = new mongoose.Types.ObjectId();
  const response = await request(app)
    .get(`/api/v1/trainers?branchId=${otherBranchId.toString()}`)
    .set('Authorization', `Bearer ${signToken(manager)}`);

  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'BRANCH_FORBIDDEN');
});

test('createMember calculates BMI and attaches selected membership plan', async (t) => {
  const gymId = new mongoose.Types.ObjectId();
  const branchId = new mongoose.Types.ObjectId();
  const ownerId = new mongoose.Types.ObjectId();
  const planId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const membershipId = new mongoose.Types.ObjectId();
  let membershipCreateInput;

  const authUser = {
    _id: ownerId,
    role: 'owner',
    status: 'active',
    gymId,
  };

  t.mock.method(Branch, 'findOne', () => ({
    select: () => ({ lean: async () => ({ _id: branchId, name: 'Downtown' }) }),
  }));
  t.mock.method(MembershipPlan, 'findOne', () => ({
    lean: async () => ({
      _id: planId,
      gymId,
      branchId,
      name: 'Quarterly Pro',
      planType: 'quarterly',
      duration: { unit: 'month', value: 3 },
      price: 450000,
      status: 'active',
    }),
  }));
  t.mock.method(Member, 'create', async (doc) => ({
    ...doc,
    _id: memberId,
    joiningDate: new Date('2026-05-01T00:00:00.000Z'),
  }));
  t.mock.method(Membership, 'create', async (doc) => {
    membershipCreateInput = doc;
    return {
      ...doc,
      _id: membershipId,
    };
  });
  t.mock.method(Member, 'updateOne', async () => ({ modifiedCount: 1 }));

  const created = await gymOpsService.createMember(authUser, {
    branchId: branchId.toString(),
    fullName: 'Riya Verma',
    phone: '+919876543210',
    gender: 'female',
    age: 26,
    bodyMetrics: {
      weightKg: 60,
      heightCm: 165,
      waistCm: 72,
      fitnessGoal: 'Strength',
    },
    membership: {
      planId: planId.toString(),
      startDate: '2026-05-01',
      discount: 50000,
      amountPaid: 400000,
      paymentMethod: 'upi',
    },
  });

  assert.equal(created.fullName, 'Riya Verma');
  assert.equal(created.bodyMetrics.bmi, 22);
  assert.equal(created.currentMembership.planName, 'Quarterly Pro');
  assert.equal(created.currentMembership.netPrice, 400000);
  assert.equal(created.currentMembership.amountDue, 0);
  assert.equal(created.currentMembership.paymentStatus, 'paid');
  assert.equal(created.currentMembership.endDate.toISOString(), '2026-07-31T00:00:00.000Z');
  assert.equal(membershipCreateInput.paymentRecords[0].amount, 400000);
});
