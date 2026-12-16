const mongoose = require('mongoose');

const Branch = require('../models/branch.model');
const Member = require('../models/member.model');
const ManagerInvitation = require('../models/manager-invitation.model');
const Membership = require('../models/membership.model');
const MembershipPlan = require('../models/membership-plan.model');
const User = require('../models/user.model');
const { ApiError } = require('../utils/api-error');

async function listBranches(gymId) {
  const branches = await Branch.find({ gymId, status: 'active' })
    .select('name nameLower address phone timezone managerId status')
    .sort({ name: 1 })
    .lean();
  const managerIds = branches.map((branch) => branch.managerId).filter(Boolean);
  const managers = managerIds.length
    ? await User.find({ _id: { $in: managerIds }, gymId, role: 'manager' })
        .select('fullName')
        .lean()
    : [];
  const managerNames = new Map(managers.map((manager) => [manager._id.toString(), manager.fullName]));

  return branches.map((branch) => ({
    id: branch._id.toString(),
    name: branch.name,
    address: branch.address,
    phone: branch.phone,
    timezone: branch.timezone,
    status: branch.status,
    managerName: branch.managerId ? managerNames.get(branch.managerId.toString()) ?? null : null,
  }));
}

function reportRange(period, offset) {
  const now = new Date();
  const base = period === 'year'
    ? new Date(Date.UTC(now.getUTCFullYear() - offset, 0, 1))
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
  const end =
    period === 'year'
      ? new Date(Date.UTC(base.getUTCFullYear() + 1, 0, 1))
      : new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 1));
  return { start: base, end };
}

function getPaymentTotal(membership, range) {
  const records = membership.paymentRecords ?? [];
  const recordedTotal = records
    .filter((payment) => payment.recordedAt >= range.start && payment.recordedAt < range.end)
    .reduce((sum, payment) => sum + payment.amount, 0);
  if (records.length > 0) return recordedTotal;
  if (
    membership.amountPaid > 0 &&
    membership.createdAt >= range.start &&
    membership.createdAt < range.end
  ) {
    return membership.amountPaid;
  }
  return 0;
}

async function getReport(gymId, { period = 'month', offset = 0, branchId } = {}) {
  const normalizedPeriod = period === 'year' ? 'year' : 'month';
  const normalizedOffset = Math.min(Math.max(Number(offset) || 0, 0), 120);
  const range = reportRange(normalizedPeriod, normalizedOffset);
  if (branchId && !mongoose.Types.ObjectId.isValid(branchId)) {
    throw new ApiError(404, 'BRANCH_NOT_FOUND', 'The branch was not found.');
  }
  const branchFilter = branchId ? { _id: branchId, gymId } : { gymId, status: 'active' };
  const branches = await Branch.find(branchFilter).select('name').lean();
  const branchIds = branches.map((branch) => branch._id);
  if (branchIds.length === 0) {
    return {
      period: normalizedPeriod,
      startDate: range.start,
      endDate: range.end,
      totals: { activeMembers: 0, newMembers: 0, memberships: 0, collected: 0, due: 0, expiring: 0 },
      branches: [],
      expiringMembers: [],
    };
  }

  const scoped = { gymId, branchId: { $in: branchIds } };
  const [members, memberships, expiringMemberships, expiringCount] = await Promise.all([
    Member.find(scoped).select('branchId status joiningDate').lean(),
    Membership.find(scoped)
      .select(
        'branchId createdAt amountPaid amountDue netPrice paymentRecords startDate endDate status',
      )
      .lean(),
    Membership.find({
      ...scoped,
      status: { $in: ['active', 'upcoming'] },
      endDate: { $gte: new Date(), $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
    })
      .select('branchId memberId planNameAtPurchase endDate')
      .sort({ endDate: 1 })
      .limit(10)
      .lean(),
    Membership.find({
      ...scoped,
      status: { $in: ['active', 'upcoming'] },
      endDate: { $gte: new Date(), $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
    }).countDocuments(),
  ]);
  const expiringMemberIds = expiringMemberships.map((membership) => membership.memberId);
  const expiringMembers = expiringMemberIds.length
    ? await Member.find({ _id: { $in: expiringMemberIds }, gymId }).select('fullName').lean()
    : [];
  const expiringMemberById = new Map(
    expiringMembers.map((member) => [member._id.toString(), member.fullName]),
  );

  const branchRows = branches.map((branch) => {
    const branchIdString = branch._id.toString();
    const branchMembers = members.filter(
      (member) => member.branchId.toString() === branchIdString,
    );
    const branchMemberships = memberships.filter(
      (membership) => membership.branchId.toString() === branchIdString,
    );
    return {
      id: branchIdString,
      name: branch.name,
      activeMembers: branchMembers.filter((member) => member.status === 'active').length,
      newMembers: branchMembers.filter(
        (member) => member.joiningDate >= range.start && member.joiningDate < range.end,
      ).length,
      memberships: branchMemberships.filter(
        (membership) => membership.createdAt >= range.start && membership.createdAt < range.end,
      ).length,
      collected: branchMemberships.reduce(
        (sum, membership) => sum + getPaymentTotal(membership, range),
        0,
      ),
      due: branchMemberships
        .filter((membership) => membership.status !== 'cancelled')
        .reduce((sum, membership) => sum + membership.amountDue, 0),
    };
  });

  const totals = branchRows.reduce(
    (summary, branch) => ({
      activeMembers: summary.activeMembers + branch.activeMembers,
      newMembers: summary.newMembers + branch.newMembers,
      memberships: summary.memberships + branch.memberships,
      collected: summary.collected + branch.collected,
      due: summary.due + branch.due,
    }),
    { activeMembers: 0, newMembers: 0, memberships: 0, collected: 0, due: 0 },
  );

  return {
    period: normalizedPeriod,
    startDate: range.start,
    endDate: range.end,
    totals: { ...totals, expiring: expiringCount },
    branches: branchRows,
    expiringMembers: expiringMemberships.map((membership) => ({
      id: membership._id.toString(),
      name: expiringMemberById.get(membership.memberId.toString()) ?? 'Member',
      planName: membership.planNameAtPurchase,
      endDate: membership.endDate,
    })),
  };
}

async function searchGym(gymId, query) {
  const trimmed = query.trim();
  if (trimmed.length < 2) return { branches: [], members: [], plans: [] };
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'i');
  const [branches, members, plans] = await Promise.all([
    Branch.find({ gymId, status: 'active', name: regex })
      .select('name address')
      .limit(10)
      .lean(),
    Member.find({ gymId, status: { $ne: 'archived' }, $or: [{ fullNameLower: regex }, { phone: regex }] })
      .select('fullName phone branchId membershipStatus')
      .limit(10)
      .lean(),
    MembershipPlan.find({ gymId, status: 'active', name: regex })
      .select('name price duration branchId')
      .limit(10)
      .lean(),
  ]);
  return {
    branches: branches.map((branch) => ({
      id: branch._id.toString(),
      name: branch.name,
      subtitle: `${branch.address.city}, ${branch.address.state}`,
    })),
    members: members.map((member) => ({
      id: member._id.toString(),
      name: member.fullName,
      subtitle: `${member.phone} · ${member.membershipStatus}`,
      branchId: member.branchId.toString(),
    })),
    plans: plans.map((plan) => ({
      id: plan._id.toString(),
      name: plan.name,
      subtitle: `₹${plan.price.toLocaleString('en-IN')} · ${plan.duration.value} ${plan.duration.unit}`,
      branchId: plan.branchId.toString(),
    })),
  };
}

async function createBranch(gymId, input) {
  try {
    const branch = await Branch.create({
      gymId,
      name: input.name,
      nameLower: input.name.toLowerCase(),
      address: input.address,
      phone: input.phone || undefined,
      timezone: 'Asia/Kolkata',
      status: 'active',
    });
    return {
      id: branch._id.toString(),
      name: branch.name,
      address: branch.address,
      phone: branch.phone,
      timezone: branch.timezone,
      status: branch.status,
      managerName: null,
    };
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'BRANCH_ALREADY_EXISTS', 'A branch with that name already exists.');
    }
    throw error;
  }
}

async function listManagerRequests(gymId) {
  const requests = await ManagerInvitation.find({
    gymId,
    type: 'request',
    status: 'pending',
  })
    .sort({ createdAt: -1 })
    .lean();
  if (requests.length === 0) return [];

  const userIds = requests.map((request) => request.userId);
  const branchIds = requests.map((request) => request.branchId);
  const [users, branches] = await Promise.all([
    User.find({ _id: { $in: userIds }, role: 'manager', status: 'pending' })
      .select('fullName email phone')
      .lean(),
    Branch.find({ _id: { $in: branchIds }, gymId }).select('name').lean(),
  ]);
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  const branchById = new Map(branches.map((branch) => [branch._id.toString(), branch]));

  return requests.flatMap((request) => {
    const user = userById.get(request.userId.toString());
    const branch = branchById.get(request.branchId.toString());
    if (!user || !branch) return [];
    return [
      {
        id: request._id.toString(),
        userId: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        branchId: branch._id.toString(),
        branchName: branch.name,
        createdAt: request.createdAt,
      },
    ];
  });
}

async function decideManagerRequest(owner, requestId, decision) {
  if (!mongoose.Types.ObjectId.isValid(requestId)) {
    throw new ApiError(404, 'REQUEST_NOT_FOUND', 'The manager request was not found.');
  }

  const filter = {
    _id: requestId,
    gymId: owner.gymId,
    type: 'request',
    status: 'pending',
  };
  const request = await ManagerInvitation.findOne(filter).lean();
  if (!request) {
    throw new ApiError(404, 'REQUEST_NOT_FOUND', 'The manager request was not found or was already decided.');
  }

  const userFilter = {
    _id: request.userId,
    role: 'manager',
    status: 'pending',
  };
  const decidedAt = new Date();

  if (decision === 'reject') {
    const rejectedUser = await User.findOneAndUpdate(
      userFilter,
      { $set: { status: 'rejected' } },
      { returnDocument: 'after' },
    );
    if (!rejectedUser) {
      throw new ApiError(409, 'REQUEST_ALREADY_DECIDED', 'The manager account is no longer pending.');
    }

    const rejectedRequest = await ManagerInvitation.findOneAndUpdate(
      filter,
      { $set: { status: 'rejected', decidedBy: owner._id, decisionAt: decidedAt } },
      { returnDocument: 'after' },
    );
    if (!rejectedRequest) {
      await User.updateOne(
        { ...userFilter, status: 'rejected' },
        { $set: { status: 'pending' } },
      );
      throw new ApiError(409, 'REQUEST_ALREADY_DECIDED', 'The manager request was already decided.');
    }
    return { id: rejectedRequest._id.toString(), status: rejectedRequest.status };
  }

  const assignedBranch = await Branch.findOneAndUpdate(
    {
      _id: request.branchId,
      gymId: owner.gymId,
      status: 'active',
      $or: [{ managerId: { $exists: false } }, { managerId: null }],
    },
    { $set: { managerId: request.userId } },
    { returnDocument: 'after' },
  );
  if (!assignedBranch) {
    throw new ApiError(409, 'BRANCH_MANAGER_ASSIGNED', 'That branch already has a primary manager.');
  }

  let approvedRequest;
  try {
    approvedRequest = await ManagerInvitation.findOneAndUpdate(
      filter,
      { $set: { status: 'approved', decidedBy: owner._id, decisionAt: decidedAt } },
      { returnDocument: 'after' },
    );
    if (!approvedRequest) {
      throw new ApiError(409, 'REQUEST_ALREADY_DECIDED', 'The manager request was already decided.');
    }

    const approvedUser = await User.findOneAndUpdate(
      userFilter,
      {
        $set: {
          status: 'active',
          gymId: owner.gymId,
          branchId: request.branchId,
        },
      },
      { returnDocument: 'after' },
    );
    if (!approvedUser) {
      throw new ApiError(409, 'REQUEST_ALREADY_DECIDED', 'The manager account is no longer pending.');
    }
  } catch (error) {
    if (approvedRequest) {
      await ManagerInvitation.updateOne(
        { _id: request._id, gymId: owner.gymId, type: 'request', status: 'approved' },
        {
        $set: { status: 'pending' },
        $unset: { decidedBy: 1, decisionAt: 1 },
        },
      );
    }
    await Branch.updateOne(
      { _id: assignedBranch._id, managerId: request.userId },
      { $unset: { managerId: 1 } },
    );
    throw error;
  }

  return { id: approvedRequest._id.toString(), status: approvedRequest.status };
}

module.exports = {
  createBranch,
  decideManagerRequest,
  listBranches,
  listManagerRequests,
  getReport,
  searchGym,
};
