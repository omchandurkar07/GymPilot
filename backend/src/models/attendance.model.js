const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    gymId: { type: mongoose.Schema.Types.ObjectId, ref: 'Gym', required: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    checkInDay: { type: String, required: true },
    checkedInAt: { type: Date, required: true, default: Date.now },
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

attendanceSchema.index(
  { gymId: 1, branchId: 1, memberId: 1, checkInDay: 1 },
  { unique: true, name: 'attendance_member_day_unique' },
);
attendanceSchema.index(
  { gymId: 1, branchId: 1, checkInDay: 1, checkedInAt: -1 },
  { name: 'attendance_branch_day' },
);

module.exports =
  mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema, 'attendance');
