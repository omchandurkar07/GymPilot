const Branch = require('../models/branch.model');
const { ApiError } = require('../utils/api-error');

async function getAssignedBranch(req, res) {
  const branch = await Branch.findOne({
    _id: req.authUser.branchId,
    gymId: req.authUser.gymId,
    status: 'active',
  })
    .select('name address phone timezone status')
    .lean();

  if (!branch) {
    throw new ApiError(404, 'ASSIGNED_BRANCH_NOT_FOUND', 'Your assigned branch is no longer available.');
  }

  res.status(200).json({
    success: true,
    data: {
      branch: {
        id: branch._id.toString(),
        name: branch.name,
        address: branch.address,
        phone: branch.phone,
        timezone: branch.timezone,
      },
    },
  });
}

module.exports = { getAssignedBranch };
