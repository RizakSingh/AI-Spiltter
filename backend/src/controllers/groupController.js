const Group = require('../models/Group');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { isMember } = require('../utils/membership');
const { emitToGroup } = require('../config/socket');

const createGroup = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  const group = await Group.create({
    name,
    description,
    members: [req.user.id],
    createdBy: req.user.id,
  });

  res.status(201).json({ success: true, data: group });
});

const listMyGroups = asyncHandler(async (req, res) => {
  const groups = await Group.find({ members: req.user.id }).sort({ createdAt: -1 });
  res.json({ success: true, data: groups });
});

const getGroup = asyncHandler(async (req, res) => {
  const group = await Group.findById(req.params.groupId).populate('members', 'name email upiId');
  if (!group) throw new ApiError(404, 'Group not found');

  if (!isMember(group.members, req.user.id)) throw new ApiError(403, 'You are not a member of this group');

  res.json({ success: true, data: group });
});

const joinGroup = asyncHandler(async (req, res) => {
  const { inviteCode } = req.body;

  const group = await Group.findOne({ inviteCode });
  if (!group) throw new ApiError(404, 'Invalid invite code');

  if (group.members.includes(req.user.id)) {
    throw new ApiError(409, 'Already a member of this group');
  }

  group.members.push(req.user.id);
  await group.save();

  emitToGroup(group._id.toString(), 'group:member-joined', { userId: req.user.id });

  res.json({ success: true, data: group });
});

const removeMember = asyncHandler(async (req, res) => {
  const { groupId, memberId } = req.params;

  const group = await Group.findById(groupId);
  if (!group) throw new ApiError(404, 'Group not found');

  if (group.createdBy.toString() !== req.user.id) {
    throw new ApiError(403, 'Only the group creator can remove members');
  }

  group.members = group.members.filter((m) => m.toString() !== memberId);
  await group.save();

  emitToGroup(groupId, 'group:member-removed', { memberId });

  res.json({ success: true, data: group });
});

module.exports = { createGroup, listMyGroups, getGroup, joinGroup, removeMember };
