const Group = require('../models/Group');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { isMember } = require('../utils/membership');
const { getGroupSettlement } = require('../services/financeService');
const {
  getCachedSettlement,
  setCachedSettlement,
} = require('../services/cacheService');

const getSettlement = asyncHandler(async (req, res) => {
  const { groupId } = req.params;

  const group = await Group.findById(groupId);
  if (!group) throw new ApiError(404, 'Group not found');

  if (!isMember(group.members, req.user.id)) throw new ApiError(403, 'You are not a member of this group');

  const cached = await getCachedSettlement(groupId);
  if (cached) {
    return res.json({ success: true, data: cached, cached: true });
  }

  const result = await getGroupSettlement(groupId);
  await setCachedSettlement(groupId, result);

  res.json({ success: true, data: result, cached: false });
});

module.exports = { getSettlement };
