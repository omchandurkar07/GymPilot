const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');

const Branch = require('../src/models/branch.model');
const Member = require('../src/models/member.model');
const Membership = require('../src/models/membership.model');
const ownerService = require('../src/services/owner.service');

test('owner report aggregates only the gym selected branch and payment history', async (t) => {
  const gymId = new mongoose.Types.ObjectId();
  const branchId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const membershipId = new mongoose.Types.ObjectId();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  t.mock.method(Branch, 'find', () => ({
    select: () => ({
      lean: async () => [{ _id: branchId, name: 'Downtown' }],
    }),
  }));
  t.mock.method(Member, 'find', (filter) => ({
    select: () => ({
      lean: async () =>
        filter._id
          ? [{ _id: memberId, fullName: 'Riya Verma' }]
          : [
              {
                _id: memberId,
                branchId,
                status: 'active',
                joiningDate: new Date(monthStart.getTime() + 86400000),
              },
            ],
    }),
  }));
  t.mock.method(Membership, 'find', (filter) => {
    if (filter.endDate) {
      return {
        countDocuments: async () => 1,
        select: () => ({
          sort: () => ({
            limit: () => ({
              lean: async () => [
                {
                  _id: membershipId,
                  branchId,
                  memberId,
                  planNameAtPurchase: 'Monthly',
                  endDate: new Date(Date.now() + 10 * 86400000),
                },
              ],
            }),
          }),
        }),
      };
    }
    return {
      select: () => ({
        lean: async () => [
          {
            _id: membershipId,
            branchId,
            createdAt: new Date(monthStart.getTime() + 86400000),
            amountPaid: 150000,
            amountDue: 50000,
            paymentRecords: [
              {
                amount: 150000,
                recordedAt: new Date(monthStart.getTime() + 86400000),
              },
            ],
            status: 'active',
          },
        ],
      }),
    };
  });

  const report = await ownerService.getReport(gymId, {
    period: 'month',
    branchId: branchId.toString(),
  });

  assert.equal(report.totals.activeMembers, 1);
  assert.equal(report.totals.newMembers, 1);
  assert.equal(report.totals.memberships, 1);
  assert.equal(report.totals.collected, 150000);
  assert.equal(report.totals.due, 50000);
  assert.equal(report.totals.expiring, 1);
  assert.equal(report.expiringMembers[0].name, 'Riya Verma');
});

test('owner search returns only gym-scoped branches, members, and plans', async (t) => {
  const gymId = new mongoose.Types.ObjectId();
  const branchId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const planId = new mongoose.Types.ObjectId();

  t.mock.method(Branch, 'find', () => ({
    select: () => ({
      limit: () => ({
        lean: async () => [
          {
            _id: branchId,
            name: 'Downtown',
            address: { city: 'Pune', state: 'Maharashtra' },
          },
        ],
      }),
    }),
  }));
  t.mock.method(Member, 'find', () => ({
    select: () => ({
      limit: () => ({
        lean: async () => [
          {
            _id: memberId,
            branchId,
            fullName: 'Riya Verma',
            phone: '+919876543210',
            membershipStatus: 'active',
          },
        ],
      }),
    }),
  }));
  t.mock.method(
    require('../src/models/membership-plan.model'),
    'find',
    () => ({
      select: () => ({
        limit: () => ({
          lean: async () => [
            {
              _id: planId,
              branchId,
              name: 'Monthly',
              price: 250000,
              duration: { value: 1, unit: 'month' },
            },
          ],
        }),
      }),
    }),
  );

  const results = await ownerService.searchGym(gymId, 'ri');

  assert.equal(results.branches[0].name, 'Downtown');
  assert.equal(results.members[0].name, 'Riya Verma');
  assert.equal(results.plans[0].name, 'Monthly');
});
