const Payment = require('../models/Payment');
const asyncHandler = require('../utils/asyncHandler');
const { recordPayment, deletePayment } = require('../services/paymentService');

const createPayment = asyncHandler(async (req, res) => {
  const { groupId, from, to, amount, note } = req.body;
  const payment = await recordPayment(groupId, req.user.id, { from, to, amount, note });
  res.status(201).json({ success: true, data: payment });
});

const listGroupPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ group: req.params.groupId })
    .sort({ createdAt: -1 })
    .populate('from', 'name email')
    .populate('to', 'name email');

  res.json({ success: true, data: payments });
});

const removePayment = asyncHandler(async (req, res) => {
  await deletePayment(req.params.paymentId, req.user.id);
  res.json({ success: true, message: 'Payment deleted' });
});

module.exports = { createPayment, listGroupPayments, removePayment };
