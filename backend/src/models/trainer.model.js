const mongoose = require('mongoose');

const trainerSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    phone: { type: String, trim: true, maxlength: 20 },
    specialty: { type: String, trim: true, maxlength: 80 },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

trainerSchema.index({ gymId: 1, branchId: 1, status: 1, name: 1 });

module.exports =
  mongoose.models.Trainer || mongoose.model('Trainer', trainerSchema, 'trainers');
