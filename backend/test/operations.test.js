process.env.NODE_ENV = 'test';

const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');

const Attendance = require('../src/models/attendance.model');
const Expense = require('../src/models/expense.model');
const Member = require('../src/models/member.model');
const gymOpsService = require('../src/services/gym-ops.service');
const operationsService = require('../src/services/operations.service');

test('checkInMember stores a branch-local day key and returns the created visit', async (t) => {
  const gymId = new mongoose.Types.ObjectId();
  const branchId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const attendanceId = new mongoose.Types.ObjectId();
  const member = { _id: memberId, fullName: 'Asha Rao', branchId };
  const branch = { _id: branchId, name: 'Westside', timezone: 'America/Los_Angeles' };

  t.mock.method(gymOpsService, 'resolveTargetBranch', async () => branch);
  t.mock.method(Member, 'findOne', () => ({
    select: () => ({ lean: async () => member }),
  }));
  t.mock.method(Attendance, 'create', async (input) => ({ ...input, _id: attendanceId }));

  const record = await operationsService.checkInMember(
    { _id: new mongoose.Types.ObjectId(), gymId, role: 'owner' },
    { memberId: memberId.toString(), branchId: branchId.toString() },
  );

  assert.equal(record.id, attendanceId.toString());
  assert.equal(record.memberId, memberId.toString());
  assert.equal(record.memberName, 'Asha Rao');
  assert.equal(record.branchName, 'Westside');
  assert.match(record.checkedInAt, /^\d{4}-\d{2}-\d{2}T/);
});

test('checkInMember returns a conflict for a duplicate same-day check-in', async (t) => {
  const gymId = new mongoose.Types.ObjectId();
  const branchId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const member = { _id: memberId, fullName: 'Asha Rao', branchId };
  const branch = { _id: branchId, name: 'Westside', timezone: 'Asia/Kolkata' };

  t.mock.method(gymOpsService, 'resolveTargetBranch', async () => branch);
  t.mock.method(Member, 'findOne', () => ({
    select: () => ({ lean: async () => member }),
  }));
  t.mock.method(Attendance, 'create', async () => {
    const error = new Error('duplicate key');
    error.code = 11000;
    throw error;
  });

  await assert.rejects(
    operationsService.checkInMember(
      { _id: new mongoose.Types.ObjectId(), gymId, role: 'owner' },
      { memberId: memberId.toString(), branchId: branchId.toString() },
    ),
    (error) => error.statusCode === 409 && error.code === 'ALREADY_CHECKED_IN',
  );
});

test('createExpense scopes the record to the resolved branch and staff user', async (t) => {
  const gymId = new mongoose.Types.ObjectId();
  const branchId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const expenseId = new mongoose.Types.ObjectId();
  const branch = { _id: branchId, name: 'Westside' };
  let savedExpense;

  t.mock.method(gymOpsService, 'resolveTargetBranch', async () => branch);
  t.mock.method(Expense, 'create', async (input) => {
    savedExpense = input;
    return { ...input, _id: expenseId };
  });

  const expense = await operationsService.createExpense(
    { _id: userId, gymId, role: 'owner' },
    { branchId: branchId.toString(), category: 'Utilities', amount: 2400 },
  );

  assert.equal(savedExpense.gymId, gymId);
  assert.equal(savedExpense.branchId, branchId);
  assert.equal(savedExpense.recordedBy, userId);
  assert.equal(expense.id, expenseId.toString());
  assert.equal(expense.amount, 2400);
  assert.equal(expense.branchName, 'Westside');
});
