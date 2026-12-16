const mongoose = require('mongoose');

const bodyMetricsSnapshotSchema = new mongoose.Schema(
  {
    weightKg: { type: Number, min: 15, max: 400 },
    heightCm: { type: Number, min: 60, max: 260 },
    bmi: { type: Number, min: 5, max: 120 },
    bodyFatPercent: { type: Number, min: 2, max: 70 },
    chestCm: { type: Number, min: 30, max: 250 },
    waistCm: { type: Number, min: 30, max: 250 },
    hipCm: { type: Number, min: 30, max: 250 },
    armCm: { type: Number, min: 10, max: 100 },
    thighCm: { type: Number, min: 15, max: 150 },
    fitnessGoal: { type: String, trim: true, maxlength: 80 },
    medicalNotes: { type: String, trim: true, maxlength: 300 },
    note: { type: String, trim: true, maxlength: 200 },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const emergencyContactSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 80 },
    phone: { type: String, trim: true, maxlength: 20 },
  },
  { _id: false },
);

const memberSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    fullNameLower: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'undisclosed'],
      default: 'undisclosed',
    },
    age: { type: Number, min: 5, max: 120 },
    address: { type: String, trim: true, maxlength: 250 },
    emergencyContact: { type: emergencyContactSchema },
    bodyMetrics: { type: bodyMetricsSnapshotSchema },
    bodyMetricHistory: { type: [bodyMetricsSnapshotSchema], default: [] },
    assignedTrainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer' },
    joiningDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'inactive', 'archived'], default: 'active' },
    whatsappOptIn: {
      status: {
        type: String,
        enum: ['opted_in', 'opted_out', 'unknown'],
        default: 'unknown',
      },
      at: { type: Date },
      source: { type: String, trim: true },
    },
    currentMembershipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Membership' },
    membershipStatus: {
      type: String,
      enum: ['none', 'upcoming', 'active', 'expired'],
      default: 'none',
    },
  },
  { timestamps: true },
);

memberSchema.index(
  { gymId: 1, branchId: 1, phone: 1 },
  { unique: true, name: 'members_branch_phone_unique' },
);
memberSchema.index(
  { gymId: 1, branchId: 1, status: 1, fullNameLower: 1 },
  { name: 'members_branch_search' },
);
memberSchema.index(
  { gymId: 1, branchId: 1, membershipStatus: 1 },
  { name: 'members_branch_membership_status' },
);

module.exports =
  mongoose.models.Member || mongoose.model('Member', memberSchema, 'members');
