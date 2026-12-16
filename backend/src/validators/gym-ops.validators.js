const { z } = require('zod');

const planDurationSchema = z
  .object({
    unit: z.enum(['month', 'day']),
    value: z.coerce.number().int().min(1).max(3650),
  })
  .strict();

const createPlanSchema = z
  .object({
    branchId: z.string().trim().min(1).optional(),
    name: z.string().trim().min(2).max(80),
    planType: z.enum(['monthly', 'quarterly', 'half_yearly', 'yearly', 'custom']).default('custom'),
    duration: planDurationSchema,
    price: z.coerce.number().int().min(0).max(100_000_000),
    description: z.string().trim().max(300).optional(),
  })
  .strict();

const updatePlanSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    planType: z.enum(['monthly', 'quarterly', 'half_yearly', 'yearly', 'custom']).optional(),
    duration: planDurationSchema.optional(),
    price: z.coerce.number().int().min(0).max(100_000_000).optional(),
    description: z.string().trim().max(300).optional(),
    status: z.enum(['active', 'archived']).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update.',
  });

const bodyMetricsSchema = z
  .object({
    weightKg: z.coerce.number().min(15).max(400).optional(),
    heightCm: z.coerce.number().min(60).max(260).optional(),
    bodyFatPercent: z.coerce.number().min(2).max(70).optional(),
    chestCm: z.coerce.number().min(30).max(250).optional(),
    waistCm: z.coerce.number().min(30).max(250).optional(),
    hipCm: z.coerce.number().min(30).max(250).optional(),
    armCm: z.coerce.number().min(10).max(100).optional(),
    thighCm: z.coerce.number().min(15).max(150).optional(),
    fitnessGoal: z.string().trim().max(80).optional(),
    medicalNotes: z.string().trim().max(300).optional(),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

const emergencyContactSchema = z
  .object({
    name: z.string().trim().max(80).optional(),
    phone: z.string().trim().max(20).optional(),
  })
  .strict();

const membershipSelectionSchema = z
  .object({
    planId: z.string().trim().min(1),
    startDate: z.string().trim().optional(),
    discount: z.coerce.number().int().min(0).max(100_000_000).default(0),
    amountPaid: z.coerce.number().int().min(0).max(100_000_000).default(0),
    paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer']).optional(),
  })
  .strict();

const createMemberSchema = z
  .object({
    branchId: z.string().trim().min(1).optional(),
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, 'Use a valid E.164 phone number.'),
    email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()).optional(),
    gender: z.enum(['male', 'female', 'other', 'undisclosed']).default('undisclosed'),
    age: z.coerce.number().int().min(5).max(120).optional(),
    address: z.string().trim().max(250).optional(),
    emergencyContact: emergencyContactSchema.optional(),
    bodyMetrics: bodyMetricsSchema.optional(),
    membership: membershipSelectionSchema.optional(),
  })
  .strict();

const updateMemberSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, 'Use a valid E.164 phone number.').optional(),
    email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()).optional(),
    gender: z.enum(['male', 'female', 'other', 'undisclosed']).optional(),
    age: z.coerce.number().int().min(5).max(120).optional(),
    address: z.string().trim().max(250).optional(),
    emergencyContact: emergencyContactSchema.optional(),
    status: z.enum(['active', 'inactive', 'archived']).optional(),
    whatsappOptIn: z.enum(['opted_in', 'opted_out']).optional(),
    bodyMetrics: bodyMetricsSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update.',
  });

const recordPaymentSchema = z
  .object({
    amount: z.coerce.number().int().min(1).max(100_000_000),
    paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer']).default('cash'),
  })
  .strict();

module.exports = {
  bodyMetricsSchema,
  createMemberSchema,
  createPlanSchema,
  membershipSelectionSchema,
  recordPaymentSchema,
  updateMemberSchema,
  updatePlanSchema,
};
