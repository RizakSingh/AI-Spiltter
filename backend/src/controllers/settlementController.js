const Expense = require('../models/Expense');
const Group = require('../models/Group');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateSettlement } = require('../services/settlementService');
const {
  getCachedSettlement,
  setCachedSettlement,
} = require('../services/cacheService');

const getSettlement = asyncHandler(async (req, res) => {
  const { groupId } = req.params;

  const group = await Group.findById(groupId);
  if (!group) throw new ApiError(404, 'Group not found');

  const isMember = group.members.some((m) => m.toString() === req.user.id);
  if (!isMember) throw new ApiError(403, 'You are not a member of this group');

  const cached = await getCachedSettlement(groupId);
  if (cached) {
    return res.json({ success: true, data: cached, cached: true });
  }

  const expenses = await Expense.find({ group: groupId });
  const result = calculateSettlement(expenses);

  await setCachedSettlement(groupId, result);

  res.json({ success: true, data: result, cached: false });
});

module.exports = { getSettlement };
