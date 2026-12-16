const express = require('express');
const { rateLimit } = require('express-rate-limit');

const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/authenticate');
const { validate } = require('../middleware/validate');
const {
  loginSchema,
  logoutSchema,
  ownerRegistrationSchema,
  ownerProfileCompletionSchema,
  accountProfileSchema,
  forgotPasswordSchema,
  googleIdTokenSchema,
  managerRegistrationSchema,
  refreshSchema,
  resetPasswordSchema,
  socialAuthSchema,
  socialRegistrationSchema,
} = require('../validators/auth.validators');

const router = express.Router();
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(req, res) {
    res.status(429).json({
      success: false,
      error: {
        code: 'AUTH_RATE_LIMITED',
        message: 'Too many sign-in attempts. Try again in 15 minutes.',
        details: [],
      },
    });
  },
});

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.method === 'POST' && req.path === '/login',
  handler(req, res) {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Try again later.',
        details: [],
      },
    });
  },
});

router.use(authRateLimit);
router.post('/register/owner', validate(ownerRegistrationSchema), authController.registerOwner);
router.post(
  '/register/manager',
  validate(managerRegistrationSchema),
  authController.registerManager,
);
router.post('/login', loginRateLimit, validate(loginSchema), authController.login);
router.post('/google', validate(googleIdTokenSchema), authController.googleSignIn);
router.post(
  '/social/register',
  validate(socialRegistrationSchema),
  authController.completeSocialRegistration,
);
router.post('/social/:provider', validate(socialAuthSchema), authController.socialSignIn);
router.post('/forgot-password', validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);
router.post('/refresh', validate(refreshSchema), authController.refresh);
router.post('/logout', validate(logoutSchema), authController.logout);
router.get('/me', authenticate, authController.me);
router.patch(
  '/profile',
  authenticate,
  validate(ownerProfileCompletionSchema),
  authController.completeOwnerProfile,
);
router.patch(
  '/account',
  authenticate,
  validate(accountProfileSchema),
  authController.updateAccountProfile,
);

module.exports = router;
