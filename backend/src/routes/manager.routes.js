const express = require('express');

const managerController = require('../controllers/manager.controller');
const { authenticate } = require('../middleware/authenticate');
const { requireActiveManager } = require('../middleware/require-active-manager');

const router = express.Router();

router.use(authenticate, requireActiveManager);
router.get('/assigned-branch', managerController.getAssignedBranch);

module.exports = router;
