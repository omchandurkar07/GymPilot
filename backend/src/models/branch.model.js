const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    line1: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, default: 'IN' },
  },
  { _id: false },
);

const branchSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    nameLower: { type: String, required: true, lowercase: true, trim: true },
    address: { type: addressSchema, required: true },
    phone: { type: String, trim: true },
    timezone: { type: String, required: true, default: 'Asia/Kolkata' },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    receiptSeq: { type: Number, default: 0 },
  },
  { timestamps: true },
);

branchSchema.index(
  { gymId: 1, nameLower: 1 },
  { unique: true, name: 'branches_gym_name_unique' },
);
branchSchema.index(
  { managerId: 1 },
  { unique: true, sparse: true, name: 'branches_manager_unique' },
);
branchSchema.index({ gymId: 1, status: 1 }, { name: 'branches_gym_status' });

module.exports =
  mongoose.models.Branch || mongoose.model('Branch', branchSchema, 'branches');
