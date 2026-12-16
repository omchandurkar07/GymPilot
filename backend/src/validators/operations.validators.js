const { z } = require('zod');

const branchIdSchema = z.string().trim().min(1).optional();

const checkInSchema = z
  .object({
    branchId: branchIdSchema,
    memberId: z.string().trim().min(1),
  })
  .strict();

const createTrainerSchema = z
  .object({
    branchId: branchIdSchema,
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().max(20).optional(),
    specialty: z.string().trim().max(80).optional(),
  })
  .strict();

const createExpenseSchema = z
  .object({
    branchId: branchIdSchema,
    category: z.string().trim().min(2).max(60),
    amount: z.coerce.number().int().min(1).max(100_000_000),
    description: z.string().trim().max(240).optional(),
    occurredAt: z.string().datetime().optional(),
  })
  .strict();

const assignTrainerSchema = z
  .object({
    memberId: z.string().trim().min(1),
  })
  .strict();

module.exports = {
  assignTrainerSchema,
  checkInSchema,
  createExpenseSchema,
  createTrainerSchema,
};
