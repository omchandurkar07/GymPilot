const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    line1: { type: String, required: true, trim: true },
    line2: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, default: 'IN' },
  },
  { _id: false },
);

const gymSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gymCode: { type: String, required: true, uppercase: true },
    address: { type: addressSchema, required: true },
    settings: {
      currency: { type: String, default: 'INR' },
      defaultTimezone: { type: String, default: 'Asia/Kolkata' },
      reminderDaysBeforeExpiry: { type: [Number], default: [7, 3, 1] },
      checkOutEnabled: { type: Boolean, default: false },
      trainerSalaryEnabled: { type: Boolean, default: false },
    },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  },
  { timestamps: true },
);

gymSchema.index({ ownerId: 1 }, { unique: true, name: 'gyms_owner_unique' });
gymSchema.index({ gymCode: 1 }, { unique: true, name: 'gyms_gym_code_unique' });

module.exports =
  mongoose.models.Gym || mongoose.model('Gym', gymSchema, 'gyms');
