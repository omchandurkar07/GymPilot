const operationsService = require('../services/operations.service');

async function listAttendance(req, res) {
  const attendance = await operationsService.listAttendance(req.authUser, {
    branchId: typeof req.query.branchId === 'string' ? req.query.branchId : undefined,
  });
  res.status(200).json({ success: true, data: { attendance } });
}

async function checkInMember(req, res) {
  const attendance = await operationsService.checkInMember(req.authUser, req.validatedBody);
  res.status(201).json({ success: true, data: { attendance } });
}

async function listTrainers(req, res) {
  const trainers = await operationsService.listTrainers(req.authUser, {
    branchId: typeof req.query.branchId === 'string' ? req.query.branchId : undefined,
  });
  res.status(200).json({ success: true, data: { trainers } });
}

async function createTrainer(req, res) {
  const trainer = await operationsService.createTrainer(req.authUser, req.validatedBody);
  res.status(201).json({ success: true, data: { trainer } });
}

async function assignMemberToTrainer(req, res) {
  const assignment = await operationsService.assignMemberToTrainer(
    req.authUser,
    req.params.trainerId,
    req.validatedBody,
  );
  res.status(200).json({ success: true, data: { assignment } });
}

async function archiveTrainer(req, res) {
  const trainer = await operationsService.archiveTrainer(req.authUser, req.params.trainerId);
  res.status(200).json({ success: true, data: { trainer } });
}

async function listExpenses(req, res) {
  const expenses = await operationsService.listExpenses(req.authUser, {
    branchId: typeof req.query.branchId === 'string' ? req.query.branchId : undefined,
  });
  res.status(200).json({ success: true, data: { expenses } });
}

async function createExpense(req, res) {
  const expense = await operationsService.createExpense(req.authUser, req.validatedBody);
  res.status(201).json({ success: true, data: { expense } });
}

async function getOperationsOverview(req, res) {
  const overview = await operationsService.getOperationsOverview(req.authUser, {
    branchId: typeof req.query.branchId === 'string' ? req.query.branchId : undefined,
  });
  res.status(200).json({ success: true, data: { overview } });
}

module.exports = {
  assignMemberToTrainer,
  archiveTrainer,
  checkInMember,
  createExpense,
  createTrainer,
  getOperationsOverview,
  listAttendance,
  listExpenses,
  listTrainers,
};
