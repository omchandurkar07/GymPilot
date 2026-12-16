const mongoose = require('mongoose');

const config = require('../src/config/env');

const demoIds = {
  gym: '665f1c2a9b1e8a0012a00001',
  owner: '665f1c2a9b1e8a0012a10000',
  managers: [
    '665f1c2a9b1e8a0012a10001',
    '665f1c2a9b1e8a0012a10002',
    '665f1c2a9b1e8a0012a10003',
  ],
  branches: [
    '665f1c2a9b1e8a0012a20001',
    '665f1c2a9b1e8a0012a20002',
    '665f1c2a9b1e8a0012a20003',
  ],
  members: [
    '665f1c2a9b1e8a0012a40001',
    '665f1c2a9b1e8a0012a40002',
    '665f1c2a9b1e8a0012a40003',
  ],
  plans: [
    '665f1c2a9b1e8a0012a50001',
    '665f1c2a9b1e8a0012a50002',
    '665f1c2a9b1e8a0012a50003',
  ],
  trainers: [
    '665f1c2a9b1e8a0012a60001',
    '665f1c2a9b1e8a0012a60002',
    '665f1c2a9b1e8a0012a60003',
  ],
  memberships: [
    '665f1c2a9b1e8a0012a70001',
    '665f1c2a9b1e8a0012a70002',
    '665f1c2a9b1e8a0012a70003',
  ],
  payments: [
    '665f1c2a9b1e8a0012a80001',
    '665f1c2a9b1e8a0012a80002',
  ],
  attendance: [
    '665f1c2a9b1e8a0012a90001',
    '665f1c2a9b1e8a0012a90002',
    '665f1c2a9b1e8a0012a90003',
  ],
  expenses: [
    '665f1c2a9b1e8a0012aa0001',
    '665f1c2a9b1e8a0012aa0002',
    '665f1c2a9b1e8a0012aa0003',
  ],
};

const objectId = (id) => new mongoose.Types.ObjectId(id);
const demoPhone = (suffix) => `+91900000${String(suffix).padStart(4, '0')}`;
const now = new Date();
const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
const daysFromToday = (days) => new Date(today.getTime() + days * 24 * 60 * 60 * 1000);
const timestamps = () => ({ createdAt: now, updatedAt: now });

function addCalendarMonths(date, months) {
  const result = new Date(date);
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDay));
  return result;
}

function localDateInKolkata(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function createDemoRecords() {
  const gymId = objectId(demoIds.gym);
  const ownerId = objectId(demoIds.owner);
  const branchIds = demoIds.branches.map(objectId);
  const managerIds = demoIds.managers.map(objectId);
  const memberIds = demoIds.members.map(objectId);
  const planIds = demoIds.plans.map(objectId);
  const trainerIds = demoIds.trainers.map(objectId);
  const membershipIds = demoIds.memberships.map(objectId);

  const branchNames = ['Downtown Fitness', 'Riverside Club', 'Northside Gym'];
  const cities = ['Indiranagar', 'Koramangala', 'Whitefield'];
  const memberNames = ['Aarav Sharma', 'Diya Nair', 'Kabir Patel'];
  const managerNames = ['Rohan Mehta', 'Ananya Rao', 'Vikram Shah'];
  const trainerNames = ['Karan Joshi', 'Meera Iyer', 'Arjun Rao'];
  const expiriesInDays = [3, 5, 7];
  const paymentsMade = [450000, 250000, 0];
  const branchCodes = ['DOW', 'RIV', 'NOR'];
  const localDate = localDateInKolkata(now);

  const users = [
    {
      _id: ownerId,
      fullName: 'GymPilot Demo Owner',
      email: 'owner@gympilot.test',
      phone: demoPhone(1),
      role: 'owner',
      gymId,
      status: 'active',
      ...timestamps(),
    },
    ...managerIds.map((id, index) => ({
      _id: id,
      fullName: managerNames[index],
      email: `manager${index + 1}@gympilot.test`,
      phone: demoPhone(index + 2),
      role: 'manager',
      gymId,
      branchId: branchIds[index],
      status: 'active',
      ...timestamps(),
    })),
  ];

  const gym = {
    _id: gymId,
    name: 'GymPilot Demo Fitness',
    ownerId,
    gymCode: 'GYMP-DEMO',
    address: {
      line1: '12 Demo Street',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      country: 'IN',
    },
    settings: {
      currency: 'INR',
      defaultTimezone: 'Asia/Kolkata',
      reminderDaysBeforeExpiry: [7, 3, 1],
      checkOutEnabled: false,
      trainerSalaryEnabled: false,
    },
    status: 'active',
    ...timestamps(),
  };

  const branches = branchIds.map((id, index) => ({
    _id: id,
    gymId,
    name: branchNames[index],
    nameLower: branchNames[index].toLowerCase(),
    address: {
      line1: `${index + 1} Demo Road`,
      city: cities[index],
      state: 'Karnataka',
      postalCode: `56000${index + 1}`,
      country: 'IN',
    },
    phone: demoPhone(index + 31),
    timezone: 'Asia/Kolkata',
    managerId: managerIds[index],
    status: 'active',
    receiptSeq: index + 1,
    ...timestamps(),
  }));

  const trainers = trainerIds.map((id, index) => ({
    _id: id,
    gymId,
    branchId: branchIds[index],
    fullName: trainerNames[index],
    phone: demoPhone(index + 21),
    specialization: ['strength training', 'conditioning'],
    schedule: [],
    status: 'active',
    joinedAt: daysFromToday(-365),
    ...timestamps(),
  }));

  const plans = planIds.map((id, index) => ({
    _id: id,
    gymId,
    branchId: branchIds[index],
    name: 'Monthly Membership',
    planType: 'monthly',
    duration: { unit: 'month', value: 1 },
    price: 450000,
    description: 'Demo monthly gym access plan.',
    status: 'active',
    ...timestamps(),
  }));

  const members = memberIds.map((id, index) => ({
    _id: id,
    gymId,
    branchId: branchIds[index],
    fullName: memberNames[index],
    fullNameLower: memberNames[index].toLowerCase(),
    phone: demoPhone(index + 11),
    email: `member${index + 1}@gympilot.test`,
    joiningDate: daysFromToday(-120 + index * 10),
    status: 'active',
    trainerId: trainerIds[index],
    whatsappOptIn: { status: 'unknown', source: 'demo_seed' },
    currentMembershipId: membershipIds[index],
    membershipStatus: 'active',
    ...timestamps(),
  }));

  const memberships = memberIds.map((memberId, index) => {
    const endDate = daysFromToday(expiriesInDays[index]);
    const startDate = addCalendarMonths(new Date(endDate.getTime() + 24 * 60 * 60 * 1000), -1);
    const amountPaid = paymentsMade[index];
    const amountDue = 450000 - amountPaid;

    return {
      _id: membershipIds[index],
      gymId,
      branchId: branchIds[index],
      memberId,
      planId: planIds[index],
      planNameAtPurchase: 'Monthly Membership',
      durationAtPurchase: { unit: 'month', value: 1 },
      priceAtPurchase: 450000,
      discount: 0,
      netPrice: 450000,
      startDate,
      endDate,
      status: 'active',
      amountPaid,
      amountDue,
      paymentStatus: amountPaid === 0 ? 'unpaid' : amountDue === 0 ? 'paid' : 'partial',
      createdBy: managerIds[index],
      ...timestamps(),
    };
  });

  const payments = memberIds.flatMap((memberId, index) => {
    if (paymentsMade[index] === 0) return [];
    return [
      {
        _id: objectId(demoIds.payments[index === 0 ? 0 : 1]),
        gymId,
        branchId: branchIds[index],
        memberId,
        membershipId: membershipIds[index],
        entryType: 'payment',
        amount: paymentsMade[index],
        method: index === 0 ? 'upi' : 'cash',
        reference: index === 0 ? 'DEMO-UPI-001' : undefined,
        paidAt: daysFromToday(-2 + index),
        receiptNo: `${branchCodes[index]}-${now.getUTCFullYear()}-0001`,
        recordedBy: managerIds[index],
        ...timestamps(),
      },
    ];
  });

  const attendance = memberIds.map((memberId, index) => ({
    _id: objectId(demoIds.attendance[index]),
    gymId,
    branchId: branchIds[index],
    memberId,
    localDate,
    checkInAt: new Date(now.getTime() - (index + 1) * 60 * 60 * 1000),
    source: 'manual',
    recordedBy: managerIds[index],
    ...timestamps(),
  }));

  const expenses = branchIds.map((branchId, index) => ({
    _id: objectId(demoIds.expenses[index]),
    gymId,
    branchId,
    category: ['Rent', 'Utilities', 'Maintenance'][index],
    amount: [8500000, 1750000, 450000][index],
    expenseDate: daysFromToday(-2),
    description: 'Demo expense record.',
    paymentMethod: index === 0 ? 'bank_transfer' : 'upi',
    recordedBy: managerIds[index],
    status: 'active',
    ...timestamps(),
  }));

  return {
    users,
    gyms: [gym],
    branches,
    trainers,
    membershipPlans: plans,
    members,
    memberships,
    payments,
    attendance,
    expenses,
  };
}

const indexes = [
  ['users', { email: 1 }, { unique: true, name: 'users_email_unique' }],
  ['gyms', { gymCode: 1 }, { unique: true, name: 'gyms_gym_code_unique' }],
  ['gyms', { ownerId: 1 }, { unique: true, name: 'gyms_owner_unique' }],
  ['branches', { gymId: 1, nameLower: 1 }, { unique: true, name: 'branches_gym_name_unique' }],
  ['branches', { managerId: 1 }, { unique: true, sparse: true, name: 'branches_manager_unique' }],
  ['members', { gymId: 1, branchId: 1, phone: 1 }, { unique: true, name: 'members_branch_phone_unique' }],
  ['membershipPlans', { gymId: 1, branchId: 1, name: 1 }, { unique: true, name: 'plans_branch_name_unique' }],
  ['memberships', { gymId: 1, branchId: 1, status: 1, endDate: 1 }, { name: 'memberships_expiry' }],
  ['payments', { branchId: 1, receiptNo: 1 }, { unique: true, name: 'payments_receipt_unique' }],
  ['attendance', { gymId: 1, branchId: 1, localDate: 1, memberId: 1 }, { name: 'attendance_branch_day_member' }],
  ['trainers', { gymId: 1, branchId: 1, status: 1 }, { name: 'trainers_branch_status' }],
  ['expenses', { gymId: 1, branchId: 1, expenseDate: -1 }, { name: 'expenses_branch_date' }],
];

async function seedDemoData() {
  if (!config.mongoUri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env first.');
  }

  const mongoUrl = new URL(config.mongoUri);
  const databaseName = decodeURIComponent(mongoUrl.pathname.replace(/^\/+/, '').split('/')[0] || '');
  const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

  if (databaseName !== 'gympilot') {
    throw new Error(`Refusing to seed database "${databaseName || '(not specified)'}"; expected "gympilot".`);
  }
  if (!localHosts.has(mongoUrl.hostname) && process.env.ALLOW_REMOTE_DEMO_SEED !== 'true') {
    throw new Error(
      'Refusing to seed a remote MongoDB. Set ALLOW_REMOTE_DEMO_SEED=true only if this is intentional.',
    );
  }

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const database = mongoose.connection.db;
    for (const [collectionName, keys, options] of indexes) {
      await database.collection(collectionName).createIndex(keys, options);
    }

    const recordsByCollection = createDemoRecords();
    const summary = {};
    for (const [collectionName, documents] of Object.entries(recordsByCollection)) {
      const result = await database.collection(collectionName).bulkWrite(
        documents.map((document) => ({
          updateOne: {
            filter: { _id: document._id },
            update: { $setOnInsert: document },
            upsert: true,
          },
        })),
        { ordered: true },
      );
      summary[collectionName] = {
        added: result.upsertedCount,
        alreadyPresent: documents.length - result.upsertedCount,
      };
    }

    console.info(JSON.stringify({ database: databaseName, seed: 'demo', collections: summary }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

seedDemoData().catch((error) => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'demo_seed.failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    }),
  );
  process.exitCode = 1;
});
