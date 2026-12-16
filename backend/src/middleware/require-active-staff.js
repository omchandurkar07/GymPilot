const { ApiError } = require('../utils/api-error');

function requireActiveStaff(req, res, next) {
  const user = req.authUser;
  const isActiveOwner = user?.role === 'owner' && user.status === 'active' && Boolean(user.gymId);
  const isActiveManager =
    user?.role === 'manager' &&
    user.status === 'active' &&
    Boolean(user.gymId) &&
    Boolean(user.branchId);

  if (!isActiveOwner && !isActiveManager) {
    return next(
      new ApiError(
        403,
        'STAFF_ACCESS_REQUIRED',
        'Only an active gym owner or approved manager can access this resource.',
      ),
    );
  }
  return next();
}

module.exports = { requireActiveStaff };
