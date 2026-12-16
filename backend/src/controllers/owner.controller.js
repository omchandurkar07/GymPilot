const ownerService = require('../services/owner.service');

async function listBranches(req, res) {
  const branches = await ownerService.listBranches(req.authUser.gymId);
  res.status(200).json({ success: true, data: { branches } });
}

async function createBranch(req, res) {
  const branch = await ownerService.createBranch(req.authUser.gymId, req.validatedBody);
  res.status(201).json({ success: true, data: { branch } });
}

async function listManagerRequests(req, res) {
  const requests = await ownerService.listManagerRequests(req.authUser.gymId);
  res.status(200).json({ success: true, data: { requests } });
}

async function decideManagerRequest(req, res) {
  const result = await ownerService.decideManagerRequest(
    req.authUser,
    req.params.requestId,
    req.validatedBody.decision,
  );
  res.status(200).json({ success: true, data: result });
}

async function getReport(req, res) {
  const report = await ownerService.getReport(req.authUser.gymId, {
    period: typeof req.query.period === 'string' ? req.query.period : undefined,
    offset: typeof req.query.offset === 'string' ? req.query.offset : undefined,
    branchId: typeof req.query.branchId === 'string' ? req.query.branchId : undefined,
  });
  res.status(200).json({ success: true, data: { report } });
}

async function searchGym(req, res) {
  const results = await ownerService.searchGym(
    req.authUser.gymId,
    typeof req.query.q === 'string' ? req.query.q : '',
  );
  res.status(200).json({ success: true, data: results });
}

module.exports = {
  createBranch,
  decideManagerRequest,
  getReport,
  listBranches,
  listManagerRequests,
  searchGym,
};
