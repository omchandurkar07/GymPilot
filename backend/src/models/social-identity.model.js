const mongoose = require('mongoose');

const socialIdentitySchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['google', 'facebook', 'x'], required: true },
    providerId: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

socialIdentitySchema.index(
  { provider: 1, providerId: 1 },
  { unique: true, name: 'social_identity_provider_unique' },
);
socialIdentitySchema.index({ userId: 1 }, { name: 'social_identity_user' });

module.exports =
  mongoose.models.SocialIdentity ||
  mongoose.model('SocialIdentity', socialIdentitySchema, 'socialIdentities');
