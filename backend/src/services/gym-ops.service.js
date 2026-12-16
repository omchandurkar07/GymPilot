const mongoose = require('mongoose');

const Branch = require('../models/branch.model');
const Member = require('../models/member.model');
const Membership = require('../models/membership.model');
const MembershipPlan = require('../models/membership-plan.model');
const { ApiError } = require('../utils/api-error');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toUtcDayStart(dateInput) {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(422, 'INVALID_DATE', 'Enter a valid start date.');
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function addCalendarMonths(date, months) {
  const result = new Date(date.getTime());
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDay));
  return result;
}

function calculateEndDate(startDate, duration) {
  const start = toUtcDayStart(startDate);
  if (duration.unit === 'month') {
    const plusMonths = addCalendarMonths(start, duration.value);
    return new Date(plusMonths.getTime() - MS_PER_DAY);
  }
  return new Date(start.getTime() + (duration.value - 1) * MS_PER_DAY);
}

function calculateBmi(weightKg, heightCm) {
  if (typeof weightKg !== 'number' || typeof heightCm !== 'number' || heightCm <= 0) {
    return undefined;
  }
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

function deriveMembershipStatus(membership, referenceDate = new Date()) {
  if (!membership) return 'none';
  if (membership.status === 'cancelled') return 'cancelled';
  const today = toUtcDayStart(referenceDate).getTime();
  const start = toUtcDayStart(membership.startDate).getTime();
  const end = toUtcDayStart(membership.endDate).getTime();
  if (today < start) return 'upcoming';
  if (today > end) return 'expired';
  return 'active';
}

function calculateDaysRemaining(membership, referenceDate = new Date()) {
  if (!membership || membership.status === 'cancelled') return null;
  const today = toUtcDayStart(referenceDate).getTime();
  const end = toUtcDayStart(membership.endDate).getTime();
  return Math.floor((end - today) / MS_PER_DAY) + 1;
}

function enrichBodyMetrics(metrics, previousMetrics) {
  if (!metrics) return undefined;
  const merged = {
    ...(previousMetrics || {}),
    ...Object.fromEntries(Object.entries(metrics).filter(([, value]) => value !== undefined)),
    recordedAt: new Date(),
  };
  const bmi = calculateBmi(merged.weightKg, merged.heightCm);
  if (bmi !== undefined) {
    merged.bmi = bmi;
  }
  return merged;
}

function hasAnyBodyMetric(metrics) {
  if (!metrics) return false;
  const metricKeys = [
    'weightKg',
    'heightCm',
    'bodyFatPercent',
    'chestCm',
    'waistCm',
    'hipCm',
    'armCm',
    'thighCm',
    'fitnessGoal',
    'medicalNotes',
    'note',
  ];
  return metricKeys.some((key) => metrics[key] !== undefined && metrics[key] !== '');
}

async function resolveTargetBranch(authUser, requestedBranchId) {
  if (authUser.role === 'manager') {
    const managerBranchId = authUser.branchId.toString();
    if (requestedBranchId && requestedBranchId !== managerBranchId) {
      throw new ApiError(403, 'BRANCH_FORBIDDEN', 'You can only access your assigned branch.');
    }
    const branch = await Branch.findOne({
      _id: authUser.branchId,
      gymId: authUser.gymId,
      status: 'active',
    })
      .select('name timezone')
      .lean();
    if (!branch) {
      throw new ApiError(404, 'BRANCH_NOT_FOUND', 'Your assigned branch was not found.');
    }
    return branch;
  }

  if (requestedBranchId) {
    if (!mongoose.Types.ObjectId.isValid(requestedBranchId)) {
      throw new ApiError(404, 'BRANCH_NOT_FOUND', 'The selected branch was not found.');
    }
    const branch = await Branch.findOne({
      _id: requestedBranchId,
      gymId: authUser.gymId,
      status: 'active',
    })
      .select('name timezone')
      .lean();
    if (!branch) {
      throw new ApiError(404, 'BRANCH_NOT_FOUND', 'The selected branch was not found.');
    }
    return branch;
  }

  const branches = await Branch.find({ gymId: authUser.gymId, status: 'active' })
    .select('name timezone')
    .sort({ name: 1 })
    .limit(2)
    .lean();
  if (branches.length === 0) {
    throw new ApiError(404, 'BRANCH_NOT_FOUND', 'Create an active branch first.');
  }
  if (branches.length > 1) {
    throw new ApiError(422, 'BRANCH_REQUIRED', 'Select which branch this record belongs to.');
  }
  return branches[0];
}

async function resolveScopedBranchIds(authUser, branchId) {
  if (authUser.role === 'manager') {
    const managerBranchId = authUser.branchId.toString();
    if (branchId && branchId !== managerBranchId) {
      throw new ApiError(403, 'BRANCH_FORBIDDEN', 'You can only access your assigned branch.');
    }
    return [authUser.branchId];
  }

  if (branchId) {
    if (!mongoose.Types.ObjectId.isValid(branchId)) {
      throw new ApiError(404, 'BRANCH_NOT_FOUND', 'The selected branch was not found.');
    }
    const branch = await Branch.findOne({
      _id: branchId,
      gymId: authUser.gymId,
      status: 'active',
    })
      .select('_id')
      .lean();
    if (!branch) {
      throw new ApiError(404, 'BRANCH_NOT_FOUND', 'The selected branch was not found.');
    }
    return [branch._id];
  }

  const branches = await Branch.find({ gymId: authUser.gymId, status: 'active' })
    .select('_id')
    .lean();
  return branches.map((b) => b._id);
}

function serializePlan(plan, branchName) {
  return {
    id: plan._id.toString(),
    branchId: plan.branchId.toString(),
    ...(branchName ? { branchName } : {}),
    name: plan.name,
    planType: plan.planType,
    duration: {
      unit: plan.duration.unit,
      value: plan.duration.value,
    },
    price: plan.price,
    ...(plan.description ? { description: plan.description } : {}),
    status: plan.status,
  };
}

function serializeMembership(membership) {
  if (!membership) return null;
  const computedStatus = deriveMembershipStatus(membership);
  return {
    id: membership._id.toString(),
    planId: membership.planId.toString(),
    planName: membership.planNameAtPurchase,
    duration: {
      unit: membership.durationAtPurchase.unit,
      value: membership.durationAtPurchase.value,
    },
    price: membership.priceAtPurchase,
    discount: membership.discount,
    netPrice: membership.netPrice,
    startDate: membership.startDate,
    endDate: membership.endDate,
    status: computedStatus,
    daysRemaining: calculateDaysRemaining(membership),
    amountPaid: membership.amountPaid,
    amountDue: membership.amountDue,
    paymentStatus: membership.paymentStatus,
    ...(membership.paymentMethod ? { paymentMethod: membership.paymentMethod } : {}),
  };
}

function serializeMemberSummary(member, branchName, currentMembership) {
  const serializedMembership = serializeMembership(currentMembership);
  const membershipStatus = serializedMembership ? serializedMembership.status : 'none';
  return {
    id: member._id.toString(),
    branchId: member.branchId.toString(),
    ...(branchName ? { branchName } : {}),
    fullName: member.fullName,
    phone: member.phone,
    ...(member.email ? { email: member.email } : {}),
    gender: member.gender,
    ...(member.age !== undefined ? { age: member.age } : {}),
    ...(member.address ? { address: member.address } : {}),
    ...(member.assignedTrainerId
      ? { assignedTrainerId: member.assignedTrainerId.toString() }
      : {}),
    whatsappOptIn: member.whatsappOptIn?.status || 'unknown',
    ...(member.emergencyContact ? { emergencyContact: member.emergencyContact } : {}),
    ...(member.bodyMetrics ? { bodyMetrics: member.bodyMetrics } : {}),
    joiningDate: member.joiningDate,
    status: member.status,
    membershipStatus: membershipStatus === 'cancelled' ? 'none' : membershipStatus,
    currentMembership: serializedMembership,
  };
}

async function listPlans(authUser, { branchId, status } = {}) {
  const branchIds = await resolveScopedBranchIds(authUser, branchId);
  if (branchIds.length === 0) return [];

  const filter = {
    gymId: authUser.gymId,
    branchId: { $in: branchIds },
    ...(status ? { status } : { status: 'active' }),
  };

  const [plans, branches] = await Promise.all([
    MembershipPlan.find(filter).sort({ price: 1, name: 1 }).lean(),
    Branch.find({ _id: { $in: branchIds }, gymId: authUser.gymId }).select('name').lean(),
  ]);
  const branchNames = new Map(branches.map((b) => [b._id.toString(), b.name]));
  return plans.map((plan) => serializePlan(plan, branchNames.get(plan.branchId.toString())));
}

async function createPlan(authUser, input) {
  const branch = await resolveTargetBranch(authUser, input.branchId);
  try {
    const plan = await MembershipPlan.create({
      gymId: authUser.gymId,
      branchId: branch._id,
      name: input.name,
      planType: input.planType,
      duration: input.duration,
      price: input.price,
      ...(input.description ? { description: input.description } : {}),
      status: 'active',
    });
    return serializePlan(plan, branch.name);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'PLAN_ALREADY_EXISTS', 'A plan with that name already exists in this branch.');
    }
    throw error;
  }
}

async function updatePlan(authUser, planId, input) {
  if (!mongoose.Types.ObjectId.isValid(planId)) {
    throw new ApiError(404, 'PLAN_NOT_FOUND', 'The membership plan was not found.');
  }

  const existing = await MembershipPlan.findOne({ _id: planId, gymId: authUser.gymId }).lean();
  if (!existing) {
    throw new ApiError(404, 'PLAN_NOT_FOUND', 'The membership plan was not found.');
  }
  await resolveTargetBranch(authUser, existing.branchId.toString());

  try {
    const updated = await MembershipPlan.findOneAndUpdate(
      { _id: planId, gymId: authUser.gymId, branchId: existing.branchId },
      { $set: input },
      { returnDocument: 'after' },
    ).lean();
    if (!updated) {
      throw new ApiError(404, 'PLAN_NOT_FOUND', 'The membership plan was not found.');
    }
    const branch = await Branch.findById(updated.branchId).select('name').lean();
    return serializePlan(updated, branch?.name);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'PLAN_ALREADY_EXISTS', 'A plan with that name already exists in this branch.');
    }
    throw error;
  }
}

async function createMembershipRecord(authUser, member, selection, renewalOfId) {
  if (!mongoose.Types.ObjectId.isValid(selection.planId)) {
    throw new ApiError(404, 'PLAN_NOT_FOUND', 'The selected membership plan was not found.');
  }

  const plan = await MembershipPlan.findOne({
    _id: selection.planId,
    gymId: authUser.gymId,
    branchId: member.branchId,
    status: 'active',
  }).lean();
  if (!plan) {
    throw new ApiError(404, 'PLAN_NOT_FOUND', 'The selected active plan was not found for this branch.');
  }

  const discount = selection.discount ?? 0;
  if (discount > plan.price) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Discount cannot exceed the plan price.');
  }
  const netPrice = plan.price - discount;
  const amountPaid = selection.amountPaid ?? 0;
  if (amountPaid > netPrice) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Amount paid cannot exceed the net plan price.');
  }

  const startDate = toUtcDayStart(selection.startDate);
  const endDate = calculateEndDate(startDate, plan.duration);
  const amountDue = Math.max(netPrice - amountPaid, 0);
  const paymentStatus = amountPaid === 0 ? 'unpaid' : amountDue === 0 ? 'paid' : 'partial';
  const status = deriveMembershipStatus({ startDate, endDate, status: 'active' });

  const membership = await Membership.create({
    gymId: authUser.gymId,
    branchId: member.branchId,
    memberId: member._id,
    planId: plan._id,
    planNameAtPurchase: plan.name,
    durationAtPurchase: plan.duration,
    priceAtPurchase: plan.price,
    discount,
    netPrice,
    startDate,
    endDate,
    status,
    ...(renewalOfId ? { renewalOf: renewalOfId } : {}),
    amountPaid,
    amountDue,
    paymentStatus,
    ...(amountPaid > 0 && selection.paymentMethod ? { paymentMethod: selection.paymentMethod } : {}),
    ...(amountPaid > 0
      ? {
          paymentRecords: [
            {
              amount: amountPaid,
              paymentMethod: selection.paymentMethod ?? 'cash',
              recordedAt: new Date(),
              recordedBy: authUser._id,
            },
          ],
        }
      : {}),
    createdBy: authUser._id,
  });

  await Member.updateOne(
    { _id: member._id },
    {
      $set: {
        currentMembershipId: membership._id,
        membershipStatus: status,
      },
    },
  );

  return membership;
}

async function listMembers(authUser, { branchId, q, membershipStatus } = {}) {
  const branchIds = await resolveScopedBranchIds(authUser, branchId);
  if (branchIds.length === 0) return [];

  const filter = {
    gymId: authUser.gymId,
    branchId: { $in: branchIds },
    status: { $ne: 'archived' },
  };
  if (q && q.trim()) {
    const trimmed = q.trim();
    const escaped = escapeRegex(trimmed);
    const digitsOnly = trimmed.replace(/\D/g, '');
    filter.$or = [
      { fullNameLower: new RegExp(escapeRegex(trimmed.toLowerCase()), 'i') },
      { phone: new RegExp(escaped, 'i') },
      ...(digitsOnly.length >= 3 ? [{ phone: new RegExp(escapeRegex(digitsOnly)) }] : []),
    ];
  }

  const [members, branches] = await Promise.all([
    Member.find(filter).sort({ createdAt: -1 }).limit(100).lean(),
    Branch.find({ _id: { $in: branchIds }, gymId: authUser.gymId }).select('name').lean(),
  ]);

  const membershipIds = members.map((m) => m.currentMembershipId).filter(Boolean);
  const memberships = membershipIds.length
    ? await Membership.find({ _id: { $in: membershipIds }, gymId: authUser.gymId }).lean()
    : [];
  const membershipById = new Map(memberships.map((m) => [m._id.toString(), m]));
  const branchNames = new Map(branches.map((b) => [b._id.toString(), b.name]));

  const summaries = members.map((member) => {
    const current = member.currentMembershipId
      ? membershipById.get(member.currentMembershipId.toString()) ?? null
      : null;
    return serializeMemberSummary(member, branchNames.get(member.branchId.toString()), current);
  });

  if (membershipStatus && ['active', 'upcoming', 'expired', 'none'].includes(membershipStatus)) {
    return summaries.filter((item) => item.membershipStatus === membershipStatus);
  }
  return summaries;
}

async function createMember(authUser, input) {
  const branch = await resolveTargetBranch(authUser, input.branchId);
  const bodyMetrics = hasAnyBodyMetric(input.bodyMetrics)
    ? enrichBodyMetrics(input.bodyMetrics)
    : undefined;

  let member;
  try {
    member = await Member.create({
      gymId: authUser.gymId,
      branchId: branch._id,
      fullName: input.fullName,
      fullNameLower: input.fullName.toLowerCase(),
      phone: input.phone,
      ...(input.email ? { email: input.email } : {}),
      gender: input.gender,
      ...(input.age !== undefined ? { age: input.age } : {}),
      ...(input.address ? { address: input.address } : {}),
      ...(input.emergencyContact ? { emergencyContact: input.emergencyContact } : {}),
      ...(bodyMetrics ? { bodyMetrics, bodyMetricHistory: [bodyMetrics] } : {}),
      joiningDate: new Date(),
      status: 'active',
      membershipStatus: 'none',
    });

    let membership = null;
    if (input.membership) {
      membership = await createMembershipRecord(authUser, member, input.membership);
    }

    return serializeMemberSummary(member, branch.name, membership);
  } catch (error) {
    if (member) {
      await Membership.deleteMany({ memberId: member._id });
      await Member.deleteOne({ _id: member._id });
    }
    if (error?.code === 11000) {
      throw new ApiError(
        409,
        'MEMBER_ALREADY_EXISTS',
        'A customer with this phone number is already registered in this branch.',
      );
    }
    throw error;
  }
}

async function loadAuthorizedMember(authUser, memberId) {
  if (!mongoose.Types.ObjectId.isValid(memberId)) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'The customer was not found.');
  }
  const member = await Member.findOne({ _id: memberId, gymId: authUser.gymId }).lean();
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'The customer was not found.');
  }
  const branch = await resolveTargetBranch(authUser, member.branchId.toString());
  return { member, branch };
}

async function getMemberDetail(authUser, memberId) {
  const { member, branch } = await loadAuthorizedMember(authUser, memberId);
  const memberships = await Membership.find({ memberId: member._id, gymId: authUser.gymId })
    .sort({ startDate: -1, createdAt: -1 })
    .lean();

  const current =
    (member.currentMembershipId &&
      memberships.find((m) => m._id.toString() === member.currentMembershipId.toString())) ||
    memberships[0] ||
    null;

  return {
    ...serializeMemberSummary(member, branch.name, current),
    bodyMetricHistory: [...(member.bodyMetricHistory || [])].reverse(),
    memberships: memberships.map(serializeMembership),
  };
}

async function updateMember(authUser, memberId, input) {
  const { member, branch } = await loadAuthorizedMember(authUser, memberId);

  const updates = {};
  if (input.fullName !== undefined) {
    updates.fullName = input.fullName;
    updates.fullNameLower = input.fullName.toLowerCase();
  }
  if (input.phone !== undefined) updates.phone = input.phone;
  if (input.email !== undefined) updates.email = input.email;
  if (input.gender !== undefined) updates.gender = input.gender;
  if (input.age !== undefined) updates.age = input.age;
  if (input.address !== undefined) updates.address = input.address;
  if (input.emergencyContact !== undefined) updates.emergencyContact = input.emergencyContact;
  if (input.status !== undefined) updates.status = input.status;
  if (input.whatsappOptIn !== undefined) {
    updates.whatsappOptIn = {
      status: input.whatsappOptIn,
      at: new Date(),
      source: 'gympilot_staff_recorded',
    };
  }

  const updateOps = {};
  if (input.bodyMetrics && hasAnyBodyMetric(input.bodyMetrics)) {
    const nextMetrics = enrichBodyMetrics(input.bodyMetrics, member.bodyMetrics);
    updates.bodyMetrics = nextMetrics;
    updateOps.$push = { bodyMetricHistory: nextMetrics };
  }
  if (Object.keys(updates).length > 0) {
    updateOps.$set = updates;
  }

  try {
    await Member.updateOne({ _id: member._id, gymId: authUser.gymId }, updateOps);
    return getMemberDetail(authUser, memberId);
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(
        409,
        'MEMBER_ALREADY_EXISTS',
        'Another customer in this branch already uses this phone number.',
      );
    }
    throw error;
  }
}

async function assignMembership(authUser, memberId, selection) {
  const { member } = await loadAuthorizedMember(authUser, memberId);
  const current = member.currentMembershipId
    ? await Membership.findOne({ _id: member.currentMembershipId, gymId: authUser.gymId }).lean()
    : null;

  let startDate = selection.startDate;
  if (!startDate && current && deriveMembershipStatus(current) === 'active') {
    const nextDay = new Date(toUtcDayStart(current.endDate).getTime() + MS_PER_DAY);
    startDate = nextDay.toISOString();
  }

  await createMembershipRecord(
    authUser,
    member,
    { ...selection, startDate },
    current?._id,
  );
  return getMemberDetail(authUser, memberId);
}

async function recordMembershipPayment(authUser, membershipId, { amount, paymentMethod }) {
  if (!mongoose.Types.ObjectId.isValid(membershipId)) {
    throw new ApiError(404, 'MEMBERSHIP_NOT_FOUND', 'The membership record was not found.');
  }
  const membership = await Membership.findOne({ _id: membershipId, gymId: authUser.gymId });
  if (!membership) {
    throw new ApiError(404, 'MEMBERSHIP_NOT_FOUND', 'The membership record was not found.');
  }
  await resolveTargetBranch(authUser, membership.branchId.toString());

  if (membership.status === 'cancelled') {
    throw new ApiError(409, 'MEMBERSHIP_CANCELLED', 'Cannot record payment for a cancelled membership.');
  }
  if (amount > membership.amountDue) {
    throw new ApiError(422, 'PAYMENT_EXCEEDS_DUE', 'Payment amount cannot exceed the remaining due.');
  }

  membership.amountPaid += amount;
  membership.amountDue = Math.max(membership.netPrice - membership.amountPaid, 0);
  membership.paymentStatus =
    membership.amountDue === 0 ? 'paid' : membership.amountPaid > 0 ? 'partial' : 'unpaid';
  if (paymentMethod) {
    membership.paymentMethod = paymentMethod;
  }
  membership.paymentRecords.push({
    amount,
    paymentMethod,
    recordedAt: new Date(),
    recordedBy: authUser._id,
  });
  await membership.save();

  return getMemberDetail(authUser, membership.memberId.toString());
}

module.exports = {
  assignMembership,
  calculateBmi,
  calculateDaysRemaining,
  calculateEndDate,
  createMember,
  createPlan,
  deriveMembershipStatus,
  getMemberDetail,
  listMembers,
  listPlans,
  recordMembershipPayment,
  resolveScopedBranchIds,
  resolveTargetBranch,
  updateMember,
  updatePlan,
};
