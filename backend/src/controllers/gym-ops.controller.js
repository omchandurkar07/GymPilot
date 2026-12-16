const gymOpsService = require('../services/gym-ops.service');

async function listPlans(req, res) {
  const plans = await gymOpsService.listPlans(req.authUser, {
    branchId: typeof req.query.branchId === 'string' ? req.query.branchId : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
  });
  res.status(200).json({ success: true, data: { plans } });
}

async function createPlan(req, res) {
  const plan = await gymOpsService.createPlan(req.authUser, req.validatedBody);
  res.status(201).json({ success: true, data: { plan } });
}

async function updatePlan(req, res) {
  const plan = await gymOpsService.updatePlan(req.authUser, req.params.planId, req.validatedBody);
  res.status(200).json({ success: true, data: { plan } });
}

async function listMembers(req, res) {
  const members = await gymOpsService.listMembers(req.authUser, {
    branchId: typeof req.query.branchId === 'string' ? req.query.branchId : undefined,
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    membershipStatus:
      typeof req.query.membershipStatus === 'string' ? req.query.membershipStatus : undefined,
  });
  res.status(200).json({ success: true, data: { members } });
}

async function createMember(req, res) {
  const member = await gymOpsService.createMember(req.authUser, req.validatedBody);
  res.status(201).json({ success: true, data: { member } });
}

async function getMemberDetail(req, res) {
  const member = await gymOpsService.getMemberDetail(req.authUser, req.params.memberId);
  res.status(200).json({ success: true, data: { member } });
}

async function updateMember(req, res) {
  const member = await gymOpsService.updateMember(
    req.authUser,
    req.params.memberId,
    req.validatedBody,
  );
  res.status(200).json({ success: true, data: { member } });
}

async function assignMembership(req, res) {
  const member = await gymOpsService.assignMembership(
    req.authUser,
    req.params.memberId,
    req.validatedBody,
  );
  res.status(201).json({ success: true, data: { member } });
}

async function recordMembershipPayment(req, res) {
  const member = await gymOpsService.recordMembershipPayment(
    req.authUser,
    req.params.membershipId,
    req.validatedBody,
  );
  res.status(200).json({ success: true, data: { member } });
}

module.exports = {
  assignMembership,
  createMember,
  createPlan,
  getMemberDetail,
  listMembers,
  listPlans,
  recordMembershipPayment,
  updateMember,
  updatePlan,
};
