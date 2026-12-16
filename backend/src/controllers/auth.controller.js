const Gym = require('../models/gym.model');
const authService = require('../services/auth.service');
const socialAuthService = require('../services/social-auth.service');

async function registerOwner(req, res) {
  const data = await authService.registerOwner(req.validatedBody, req.get('user-agent'));
  res.status(201).json({ success: true, data });
}

async function registerManager(req, res) {
  const data = await authService.registerManager(req.validatedBody, req.get('user-agent'));
  res.status(201).json({ success: true, data });
}

async function login(req, res) {
  const data = await authService.login(req.validatedBody, req.get('user-agent'));
  res.status(200).json({ success: true, data });
}

async function socialSignIn(req, res) {
  const data = await socialAuthService.signIn(
    req.params.provider,
    req.validatedBody,
    req.get('user-agent'),
  );
  res.status(200).json({ success: true, data });
}

async function googleSignIn(req, res) {
  const data = await socialAuthService.signInWithGoogleIdToken(
    req.validatedBody.idToken,
    req.get('user-agent'),
  );
  res.status(200).json({ success: true, data });
}

async function completeSocialRegistration(req, res) {
  const data = await authService.completeSocialRegistration(
    req.validatedBody,
    req.get('user-agent'),
  );
  res.status(201).json({ success: true, data });
}

async function refresh(req, res) {
  const data = await authService.refreshSession(req.validatedBody.refreshToken);
  res.status(200).json({ success: true, data });
}

async function logout(req, res) {
  await authService.logout(req.validatedBody.refreshToken);
  res.status(204).end();
}

async function forgotPassword(req, res) {
  await authService.requestPasswordReset(req.validatedBody.email);
  res.status(202).json({
    success: true,
    data: { message: 'If an active account matches this email, a reset code will be sent.' },
  });
}

async function resetPassword(req, res) {
  await authService.resetPassword(req.validatedBody);
  res.status(204).end();
}

async function me(req, res) {
  const canViewGym = req.authUser.status === 'active';
  const gym = canViewGym && req.authUser.gymId
    ? await Gym.findById(req.authUser.gymId).select('name gymCode status address').lean()
    : null;

  res.status(200).json({
    success: true,
    data: {
      user: authService.serializeUser(req.authUser),
      gym: gym
        ? {
            id: gym._id.toString(),
            name: gym.name,
            gymCode: gym.gymCode,
            status: gym.status,
            address: gym.address,
          }
        : null,
    },
  });
}

async function completeOwnerProfile(req, res) {
  const data = await authService.completeOwnerProfile(req.authUser, req.validatedBody);
  res.status(200).json({ success: true, data });
}

async function updateAccountProfile(req, res) {
  const data = await authService.updateAccountProfile(req.authUser, req.validatedBody);
  res.status(200).json({ success: true, data });
}

module.exports = {
  forgotPassword,
  googleSignIn,
  login,
  logout,
  me,
  refresh,
  registerManager,
  registerOwner,
  resetPassword,
  socialSignIn,
  completeSocialRegistration,
  completeOwnerProfile,
  updateAccountProfile,
};
