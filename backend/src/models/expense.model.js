const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    amount: { type: Number, required: true, min: 1, max: 100_000_000 },
    description: { type: String, trim: true, maxlength: 240 },
    occurredAt: { type: Date, required: true, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

expenseSchema.index({ gymId: 1, branchId: 1, occurredAt: -1 });

module.exports =
  mongoose.models.Expense || mongoose.model('Expense', expenseSchema, 'expenses');
