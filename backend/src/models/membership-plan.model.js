const mongoose = require('mongoose');

const durationSchema = new mongoose.Schema(
  {
    unit: { type: String, enum: ['month', 'day'], required: true },
    value: { type: Number, required: true, min: 1, max: 3650 },
  },
  { _id: false },
);

const membershipPlanSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    planType: {
      type: String,
      enum: ['monthly', 'quarterly', 'half_yearly', 'yearly', 'custom'],
      required: true,
    },
    duration: { type: durationSchema, required: true },
    price: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true },
);

membershipPlanSchema.index({ gymId: 1, branchId: 1, status: 1 }, { name: 'plans_branch_status' });
membershipPlanSchema.index(
  { gymId: 1, branchId: 1, name: 1 },
  { unique: true, name: 'plans_branch_name_unique' },
);

module.exports =
  mongoose.models.MembershipPlan ||
  mongoose.model('MembershipPlan', membershipPlanSchema, 'membershipPlans');
