const express = require('express');

const ownerController = require('../controllers/owner.controller');
const { authenticate } = require('../middleware/authenticate');
const { requireOwner } = require('../middleware/require-owner');
const { validate } = require('../middleware/validate');
const {
  branchSchema,
  managerDecisionSchema,
} = require('../validators/auth.validators');

const router = express.Router();

router.use(authenticate, requireOwner);
router.get('/branches', ownerController.listBranches);
router.get('/reports', ownerController.getReport);
router.get('/search', ownerController.searchGym);
router.post('/branches', validate(branchSchema), ownerController.createBranch);
router.get('/manager-requests', ownerController.listManagerRequests);
router.post(
  '/manager-requests/:requestId',
  validate(managerDecisionSchema),
  ownerController.decideManagerRequest,
);

module.exports = router;
