const User = require('../models/user.model');
const { ApiError } = require('../utils/api-error');
const { verifyAccessToken } = require('../services/auth.service');

async function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return next(new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.'));
  }

  let claims;
  try {
    claims = verifyAccessToken(authorization.slice('Bearer '.length));
  } catch {
    return next(new ApiError(401, 'UNAUTHENTICATED', 'Your session is invalid or expired.'));
  }

  if (typeof claims !== 'object' || typeof claims.sub !== 'string') {
    return next(new ApiError(401, 'UNAUTHENTICATED', 'Your session is invalid or expired.'));
  }

  const user = await User.findById(claims.sub)
    .select('fullName email phone avatarDataUrl profileCompleted role gymId branchId status')
    .lean();
  if (!user) {
    return next(new ApiError(401, 'UNAUTHENTICATED', 'Your account could not be found.'));
  }
  const canViewAccount =
    user.status === 'active' ||
    (user.role === 'manager' && ['pending', 'rejected'].includes(user.status));
  if (!canViewAccount) {
    return next(new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not active.'));
  }

  req.authUser = user;
  return next();
}

module.exports = { authenticate };
