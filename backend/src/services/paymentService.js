const Payment = require('../models/Payment');
const Group = require('../models/Group');
const ApiError = require('../utils/apiError');
const { toIdList } = require('../utils/membership');
const { invalidateSettlementCache } = require('./cacheService');
const { emitToGroup } = require('../config/socket');

// Pure authorization rules for settle-up payments - no DB access, so this is
// unit-tested directly: both parties must be group members, a payment can't
// be recorded against yourself, and only the payer or recipient may record it
// (never a third member vouching for someone else's transaction).
function assertPaymentAllowed(memberIds, actingUserId, { from, to }) {
  if (!memberIds.includes(from) || !memberIds.includes(to)) {
    throw new ApiError(400, 'Both parties must be members of this group');
  }
  if (from === to) {
    throw new ApiError(400, 'Cannot record a payment to yourself');
  }
  if (actingUserId !== from && actingUserId !== to) {
    throw new ApiError(403, 'Only the payer or the recipient can record this payment');
  }
}

async function recordPayment(groupId, actingUserId, { from, to, amount, note }) {
  const group = await Group.findById(groupId);
  if (!group) throw new ApiError(404, 'Group not found');

  const payerId = from || actingUserId;
  assertPaymentAllowed(toIdList(group.members), actingUserId, { from: payerId, to });

  const payment = await Payment.create({ group: groupId, from: payerId, to, amount, note });
  await invalidateSettlementCache(groupId);
  await payment.populate([
    { path: 'from', select: 'name email' },
    { path: 'to', select: 'name email' },
  ]);
  emitToGroup(groupId, 'payment:recorded', payment);
  return payment;
}

async function deletePayment(paymentId, actingUserId) {
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new ApiError(404, 'Payment not found');
  if (payment.from.toString() !== actingUserId) {
    throw new ApiError(403, 'Only the person who recorded this payment can delete it');
  }

  const groupId = payment.group.toString();
  await payment.deleteOne();
  await invalidateSettlementCache(groupId);
  emitToGroup(groupId, 'payment:deleted', { paymentId: payment._id });
  return payment;
}

module.exports = { recordPayment, deletePayment, assertPaymentAllowed };
