const { ApiError } = require('../utils/api-error');

function requireActiveManager(req, res, next) {
  if (
    req.authUser?.role !== 'manager' ||
    req.authUser.status !== 'active' ||
    !req.authUser.gymId ||
    !req.authUser.branchId
  ) {
    return next(
      new ApiError(403, 'ACTIVE_MANAGER_REQUIRED', 'An approved manager account is required.'),
    );
  }
  return next();
}

module.exports = { requireActiveManager };
