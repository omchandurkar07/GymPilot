const mongoose = require('mongoose');

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    deviceInfo: { type: String, maxlength: 200 },
    createdAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    avatarDataUrl: { type: String, maxlength: 180_000 },
    passwordHash: { type: String, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    role: { type: String, enum: ['owner', 'manager'], required: true },
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym' },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
    profileCompleted: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['active', 'pending', 'rejected', 'suspended', 'removed'],
      required: true,
    },
    refreshTokens: { type: [refreshTokenSchema], default: [], select: false },
    failedLoginCount: { type: Number, default: 0, select: false },
    lockedUntil: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true, name: 'users_email_unique' });

module.exports =
  mongoose.models.User || mongoose.model('User', userSchema, 'users');
