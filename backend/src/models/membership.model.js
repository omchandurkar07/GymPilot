const mongoose = require('mongoose');

const durationSnapshotSchema = new mongoose.Schema(
  {
    unit: { type: String, enum: ['month', 'day'], required: true },
    value: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const paymentRecordSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 1 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'bank_transfer'],
      required: true,
    },
    recordedAt: { type: Date, required: true, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: true },
);

const membershipSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'MembershipPlan', required: true },
    planNameAtPurchase: { type: String, required: true, trim: true },
    durationAtPurchase: { type: durationSnapshotSchema, required: true },
    priceAtPurchase: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    netPrice: { type: Number, required: true, min: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'expired', 'cancelled'],
      default: 'active',
    },
    renewalOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Membership' },
    amountPaid: { type: Number, default: 0, min: 0 },
    amountDue: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'partial', 'paid'],
      default: 'unpaid',
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'bank_transfer'],
    },
    paymentRecords: { type: [paymentRecordSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

membershipSchema.index(
  { gymId: 1, branchId: 1, status: 1, endDate: 1 },
  { name: 'memberships_branch_expiry' },
);
membershipSchema.index(
  { gymId: 1, branchId: 1, 'paymentRecords.recordedAt': 1 },
  { name: 'memberships_branch_payment_history' },
);
membershipSchema.index({ memberId: 1, startDate: -1 }, { name: 'memberships_member_history' });
membershipSchema.index(
  { gymId: 1, branchId: 1, paymentStatus: 1 },
  { name: 'memberships_branch_payment_status' },
);

module.exports =
  mongoose.models.Membership ||
  mongoose.model('Membership', membershipSchema, 'memberships');
