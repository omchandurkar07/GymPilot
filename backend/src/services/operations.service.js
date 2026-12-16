const mongoose = require('mongoose');

const Attendance = require('../models/attendance.model');
const Branch = require('../models/branch.model');
const Expense = require('../models/expense.model');
const Member = require('../models/member.model');
const Trainer = require('../models/trainer.model');
const gymOpsService = require('./gym-ops.service');
const { ApiError } = require('../utils/api-error');

function dayKey(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function serializeTrainer(trainer, branchName) {
  return {
    id: trainer._id.toString(),
    branchId: trainer.branchId.toString(),
    branchName,
    name: trainer.name,
    ...(trainer.phone ? { phone: trainer.phone } : {}),
    ...(trainer.specialty ? { specialty: trainer.specialty } : {}),
    status: trainer.status,
  };
}

function serializeExpense(expense, branchName) {
  return {
    id: expense._id.toString(),
    branchId: expense.branchId.toString(),
    branchName,
    category: expense.category,
    amount: expense.amount,
    ...(expense.description ? { description: expense.description } : {}),
    occurredAt: expense.occurredAt.toISOString(),
  };
}

async function scopedBranches(authUser, branchId) {
  const ids = await gymOpsService.resolveScopedBranchIds(authUser, branchId);
  if (ids.length === 0) return [];
  return Branch.find({ _id: { $in: ids }, gymId: authUser.gymId })
    .select('name timezone')
    .lean();
}

async function listAttendance(authUser, { branchId } = {}) {
  const branches = await scopedBranches(authUser, branchId);
  if (branches.length === 0) return [];
  const now = new Date();
  const dayFilters = branches.map((branch) => ({
    branchId: branch._id,
    checkInDay: dayKey(now, branch.timezone),
  }));
  const records = await Attendance.find({
    gymId: authUser.gymId,
    $or: dayFilters,
  })
    .sort({ checkedInAt: -1 })
    .limit(300)
    .lean();
  const memberIds = records.map((record) => record.memberId);
  const members = memberIds.length
    ? await Member.find({ _id: { $in: memberIds }, gymId: authUser.gymId })
        .select('fullName')
        .lean()
    : [];
  const memberNames = new Map(members.map((member) => [member._id.toString(), member.fullName]));
  const branchNames = new Map(branches.map((branch) => [branch._id.toString(), branch.name]));
  return records.map((record) => ({
    id: record._id.toString(),
    memberId: record.memberId.toString(),
    memberName: memberNames.get(record.memberId.toString()) || 'Member',
    branchId: record.branchId.toString(),
    branchName: branchNames.get(record.branchId.toString()) || '',
    checkedInAt: record.checkedInAt.toISOString(),
  }));
}

async function checkInMember(authUser, { branchId, memberId }) {
  if (!mongoose.Types.ObjectId.isValid(memberId)) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'The member was not found.');
  }
  const member = await Member.findOne({
    _id: memberId,
    gymId: authUser.gymId,
    status: 'active',
  })
    .select('fullName branchId')
    .lean();
  if (!member) {
    throw new ApiError(404, 'MEMBER_NOT_FOUND', 'The active member was not found.');
  }
  const branch = await gymOpsService.resolveTargetBranch(authUser, branchId || member.branchId.toString());
  if (branch._id.toString() !== member.branchId.toString()) {
    throw new ApiError(422, 'MEMBER_BRANCH_MISMATCH', 'The member belongs to a different branch.');
  }

  const checkedInAt = new Date();
  try {
    const record = await Attendance.create({
      gymId: authUser.gymId,
      branchId: branch._id,
      memberId: member._id,
      checkInDay: dayKey(checkedInAt, branch.timezone),
      checkedInAt,
      checkedInBy: authUser._id,
    });
    return {
      id: record._id.toString(),
      memberId: member._id.toString(),
      memberName: member.fullName,
      branchId: branch._id.toString(),
      branchName: branch.name,
      checkedInAt: checkedInAt.toISOString(),
    };
  } catch (error) {
    if (error?.code === 11000) {
      throw new ApiError(409, 'ALREADY_CHECKED_IN', 'This member is already checked in today.');
    }
    throw error;
  }
}

async function listTrainers(authUser, { branchId } = {}) {
  const branches = await scopedBranches(authUser, branchId);
  if (branches.length === 0) return [];
  const trainers = await Trainer.find({
    gymId: authUser.gymId,
    branchId: { $in: branches.map((branch) => branch._id) },
    status: 'active',
  })
    .sort({ name: 1 })
    .limit(200)
    .lean();
  const assignedMembers = trainers.length
    ? await Member.find({
        gymId: authUser.gymId,
        assignedTrainerId: { $in: trainers.map((trainer) => trainer._id) },
        status: { $ne: 'archived' },
      })
        .select('fullName assignedTrainerId')
        .lean()
    : [];
  const membersByTrainer = new Map();
  for (const member of assignedMembers) {
    const trainerKey = member.assignedTrainerId.toString();
    const list = membersByTrainer.get(trainerKey) || [];
    list.push({ id: member._id.toString(), name: member.fullName });
    membersByTrainer.set(trainerKey, list);
  }
  const branchNames = new Map(branches.map((branch) => [branch._id.toString(), branch.name]));
  return trainers.map((trainer) => ({
    ...serializeTrainer(trainer, branchNames.get(trainer.branchId.toString()) || ''),
    assignedMembers: membersByTrainer.get(trainer._id.toString()) || [],
  }));
}

async function createTrainer(authUser, input) {
  const branch = await gymOpsService.resolveTargetBranch(authUser, input.branchId);
  const trainer = await Trainer.create({
    gymId: authUser.gymId,
    branchId: branch._id,
    name: input.name,
    ...(input.phone ? { phone: input.phone } : {}),
    ...(input.specialty ? { specialty: input.specialty } : {}),
    createdBy: authUser._id,
  });
  return { ...serializeTrainer(trainer, branch.name), assignedMembers: [] };
}

async function assignMemberToTrainer(authUser, trainerId, { memberId }) {
  if (!mongoose.Types.ObjectId.isValid(trainerId) || !mongoose.Types.ObjectId.isValid(memberId)) {
    throw new ApiError(404, 'TRAINER_OR_MEMBER_NOT_FOUND', 'The trainer or member was not found.');
  }
  const [trainer, member] = await Promise.all([
    Trainer.findOne({ _id: trainerId, gymId: authUser.gymId, status: 'active' }).lean(),
    Member.findOne({ _id: memberId, gymId: authUser.gymId, status: 'active' }).lean(),
  ]);
  if (!trainer || !member) {
    throw new ApiError(404, 'TRAINER_OR_MEMBER_NOT_FOUND', 'The active trainer or member was not found.');
  }
  await gymOpsService.resolveTargetBranch(authUser, trainer.branchId.toString());
  if (trainer.branchId.toString() !== member.branchId.toString()) {
    throw new ApiError(422, 'TRAINER_BRANCH_MISMATCH', 'The trainer and member must belong to the same branch.');
  }
  await Member.updateOne(
    { _id: member._id, gymId: authUser.gymId },
    { $set: { assignedTrainerId: trainer._id } },
  );
  return { trainerId: trainer._id.toString(), memberId: member._id.toString() };
}

async function archiveTrainer(authUser, trainerId) {
  if (!mongoose.Types.ObjectId.isValid(trainerId)) {
    throw new ApiError(404, 'TRAINER_NOT_FOUND', 'The trainer was not found.');
  }
  const trainer = await Trainer.findOne({
    _id: trainerId,
    gymId: authUser.gymId,
    status: 'active',
  });
  if (!trainer) throw new ApiError(404, 'TRAINER_NOT_FOUND', 'The trainer was not found.');
  const branch = await gymOpsService.resolveTargetBranch(authUser, trainer.branchId.toString());
  trainer.status = 'archived';
  await trainer.save();
  return serializeTrainer(trainer, branch.name);
}

async function listExpenses(authUser, { branchId } = {}) {
  const branches = await scopedBranches(authUser, branchId);
  if (branches.length === 0) return [];
  const expenses = await Expense.find({
    gymId: authUser.gymId,
    branchId: { $in: branches.map((branch) => branch._id) },
  })
    .sort({ occurredAt: -1 })
    .limit(100)
    .lean();
  const branchNames = new Map(branches.map((branch) => [branch._id.toString(), branch.name]));
  return expenses.map((expense) =>
    serializeExpense(expense, branchNames.get(expense.branchId.toString()) || ''),
  );
}

async function createExpense(authUser, input) {
  const branch = await gymOpsService.resolveTargetBranch(authUser, input.branchId);
  const expense = await Expense.create({
    gymId: authUser.gymId,
    branchId: branch._id,
    category: input.category,
    amount: input.amount,
    ...(input.description ? { description: input.description } : {}),
    occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
    recordedBy: authUser._id,
  });
  return serializeExpense(expense, branch.name);
}

async function getOperationsOverview(authUser, { branchId } = {}) {
  const branches = await scopedBranches(authUser, branchId);
  if (branches.length === 0) {
    return { checkedInToday: 0, activeTrainers: 0, monthlyExpenses: 0 };
  }
  const now = new Date();
  const branchIds = branches.map((branch) => branch._id);
  const attendanceFilters = branches.map((branch) => ({
    branchId: branch._id,
    checkInDay: dayKey(now, branch.timezone),
  }));
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [checkedInToday, activeTrainers, expenseTotals] = await Promise.all([
    Attendance.countDocuments({ gymId: authUser.gymId, $or: attendanceFilters }),
    Trainer.countDocuments({ gymId: authUser.gymId, branchId: { $in: branchIds }, status: 'active' }),
    Expense.aggregate([
      {
        $match: {
          gymId: authUser.gymId,
          branchId: { $in: branchIds },
          occurredAt: { $gte: monthStart, $lte: now },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);
  return {
    checkedInToday,
    activeTrainers,
    monthlyExpenses: expenseTotals[0]?.total || 0,
  };
}

module.exports = {
  assignMemberToTrainer,
  archiveTrainer,
  checkInMember,
  createExpense,
  createTrainer,
  getOperationsOverview,
  listAttendance,
  listExpenses,
  listTrainers,
};
