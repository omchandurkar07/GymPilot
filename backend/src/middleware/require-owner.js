const { ApiError } = require('../utils/api-error');

function requireOwner(req, res, next) {
  if (req.authUser?.role !== 'owner' || req.authUser.status !== 'active' || !req.authUser.gymId) {
    return next(new ApiError(403, 'OWNER_ACCESS_REQUIRED', 'Only an active gym owner can do this.'));
  }
  return next();
}

module.exports = { requireOwner };
