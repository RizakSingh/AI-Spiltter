const Payment = require('../models/Payment');
const Group = require('../models/Group');
const ApiError = require('../utils/apiError');
const { invalidateSettlementCache } = require('./cacheService');
const { emitToGroup } = require('../config/socket');

async function recordPayment(groupId, actingUserId, { from, to, amount, note }) {
  const group = await Group.findById(groupId);
  if (!group) throw new ApiError(404, 'Group not found');

  const payerId = from || actingUserId;
  const memberIds = group.members.map((m) => m.toString());

  if (!memberIds.includes(payerId) || !memberIds.includes(to)) {
    throw new ApiError(400, 'Both parties must be members of this group');
  }
  if (payerId === to) {
    throw new ApiError(400, 'Cannot record a payment to yourself');
  }
  if (actingUserId !== payerId && actingUserId !== to) {
    throw new ApiError(403, 'Only the payer or the recipient can record this payment');
  }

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

module.exports = { recordPayment, deletePayment };
