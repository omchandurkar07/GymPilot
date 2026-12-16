const { z } = require('zod');

const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/[a-z]/, 'Must include a lowercase letter.')
  .regex(/[A-Z]/, 'Must include an uppercase letter.')
  .regex(/\d/, 'Must include a number.');

const ownerRegistrationSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    phone: z.string().regex(/^\+[1-9]\d{7,14}$/, 'Use an E.164 phone number.'),
    password: passwordSchema,
    gymName: z.string().trim().min(2).max(100).optional(),
    address: z
      .object({
        line1: z.string().trim().min(2).max(150),
        line2: z.string().trim().max(150).optional(),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
        postalCode: z.string().trim().min(3).max(16),
        country: z.string().trim().length(2).default('IN'),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (value) => (value.gymName === undefined) === (value.address === undefined),
    'Provide both gymName and address, or omit both to complete your profile later.',
  );

const ownerProfileCompletionSchema = z
  .object({
    gymName: z.string().trim().min(2).max(100),
    address: z
      .object({
        line1: z.string().trim().min(2).max(150),
        line2: z.string().trim().max(150).optional(),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
        postalCode: z.string().trim().min(3).max(16),
        country: z.string().trim().length(2).default('IN'),
      })
      .strict(),
  })
  .strict();

const accountProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    phone: z.string().regex(/^\+[1-9]\d{7,14}$/).optional(),
    avatarDataUrl: z
      .string()
      .regex(/^data:image\/(jpeg|png|webp);base64,/)
      .max(180_000)
      .nullable()
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one profile field to update.',
  });

const managerRegistrationSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    phone: z.string().regex(/^\+[1-9]\d{7,14}$/, 'Use an E.164 phone number.'),
    password: passwordSchema,
    gymName: z.string().trim().min(2).max(100),
    requestedBranch: z.string().trim().min(2).max(80),
  })
  .strict();

const branchSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().regex(/^\+[1-9]\d{7,14}$/).optional().or(z.literal('')),
    address: z
      .object({
        line1: z.string().trim().min(2).max(150),
        city: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80),
        postalCode: z.string().trim().min(3).max(16),
        country: z.string().trim().length(2).default('IN'),
      })
      .strict(),
  })
  .strict();

const managerDecisionSchema = z
  .object({
    decision: z.enum(['approve', 'reject']),
  })
  .strict();

const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  })
  .strict();

const resetPasswordSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    token: z.string().min(32).max(256),
    password: passwordSchema,
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    password: z.string().min(1).max(128),
  })
  .strict();

const socialAuthSchema = z
  .object({
    clientId: z.string().min(1).max(512),
    code: z.string().min(1).max(4096),
    codeVerifier: z.string().min(43).max(128),
    redirectUri: z.string().url().max(2048),
  })
  .strict();

const googleIdTokenSchema = z
  .object({
    idToken: z.string().min(1).max(16384),
  })
  .strict();

const socialRegistrationBaseSchema = z.object({
  registrationToken: z.string().min(32).max(4096),
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/, 'Use an E.164 phone number.'),
});

const socialRegistrationSchema = z.discriminatedUnion('role', [
  socialRegistrationBaseSchema
    .extend({
      role: z.literal('owner'),
      gymName: z.string().trim().min(2).max(100),
      address: z
        .object({
          line1: z.string().trim().min(2).max(150),
          line2: z.string().trim().max(150).optional(),
          city: z.string().trim().min(2).max(80),
          state: z.string().trim().min(2).max(80),
          postalCode: z.string().trim().min(3).max(16),
          country: z.string().trim().length(2).default('IN'),
        })
        .strict(),
    })
    .strict(),
  socialRegistrationBaseSchema
    .extend({
      role: z.literal('manager'),
      gymName: z.string().trim().min(2).max(100),
      requestedBranch: z.string().trim().min(2).max(80),
    })
    .strict(),
]);

const refreshSchema = z
  .object({
    refreshToken: z.string().min(32).max(256),
  })
  .strict();

const logoutSchema = refreshSchema;

module.exports = {
  loginSchema,
  logoutSchema,
  ownerRegistrationSchema,
  ownerProfileCompletionSchema,
  accountProfileSchema,
  managerDecisionSchema,
  managerRegistrationSchema,
  branchSchema,
  forgotPasswordSchema,
  googleIdTokenSchema,
  refreshSchema,
  resetPasswordSchema,
  socialAuthSchema,
  socialRegistrationSchema,
};
