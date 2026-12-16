const express = require('express');

const gymOpsController = require('../controllers/gym-ops.controller');
const operationsController = require('../controllers/operations.controller');
const { authenticate } = require('../middleware/authenticate');
const { requireActiveStaff } = require('../middleware/require-active-staff');
const { validate } = require('../middleware/validate');
const {
  createMemberSchema,
  createPlanSchema,
  membershipSelectionSchema,
  recordPaymentSchema,
  updateMemberSchema,
  updatePlanSchema,
} = require('../validators/gym-ops.validators');
const {
  assignTrainerSchema,
  checkInSchema,
  createExpenseSchema,
  createTrainerSchema,
} = require('../validators/operations.validators');

const router = express.Router();

router.use(authenticate, requireActiveStaff);

router.get('/plans', gymOpsController.listPlans);
router.post('/plans', validate(createPlanSchema), gymOpsController.createPlan);
router.patch('/plans/:planId', validate(updatePlanSchema), gymOpsController.updatePlan);

router.get('/members', gymOpsController.listMembers);
router.post('/members', validate(createMemberSchema), gymOpsController.createMember);
router.get('/members/:memberId', gymOpsController.getMemberDetail);
router.patch('/members/:memberId', validate(updateMemberSchema), gymOpsController.updateMember);
router.post(
  '/members/:memberId/memberships',
  validate(membershipSelectionSchema),
  gymOpsController.assignMembership,
);
router.post(
  '/memberships/:membershipId/payments',
  validate(recordPaymentSchema),
  gymOpsController.recordMembershipPayment,
);
router.get('/attendance', operationsController.listAttendance);
router.post('/attendance/check-in', validate(checkInSchema), operationsController.checkInMember);
router.get('/trainers', operationsController.listTrainers);
router.post('/trainers', validate(createTrainerSchema), operationsController.createTrainer);
router.post(
  '/trainers/:trainerId/assign',
  validate(assignTrainerSchema),
  operationsController.assignMemberToTrainer,
);
router.post('/trainers/:trainerId/archive', operationsController.archiveTrainer);
router.get('/expenses', operationsController.listExpenses);
router.post('/expenses', validate(createExpenseSchema), operationsController.createExpense);
router.get('/operations-overview', operationsController.getOperationsOverview);

module.exports = router;
