const mongoose = require('mongoose');

const managerInvitationSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    type: { type: String, enum: ['invite', 'request'], required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'revoked', 'expired', 'accepted'],
      default: 'pending',
      required: true,
    },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decisionAt: { type: Date },
  },
  { timestamps: true },
);

managerInvitationSchema.index(
  { gymId: 1, status: 1, createdAt: -1 },
  { name: 'manager_invites_gym_status' },
);
managerInvitationSchema.index(
  { userId: 1, status: 1 },
  { name: 'manager_invites_user_status' },
);

module.exports =
  mongoose.models.ManagerInvitation ||
  mongoose.model('ManagerInvitation', managerInvitationSchema, 'managerInvitations');
