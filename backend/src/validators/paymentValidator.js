const { body } = require('express-validator');

const recordPaymentValidator = [
  body('groupId').notEmpty().withMessage('groupId is required'),
  body('to').notEmpty().withMessage('to (recipient user id) is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('note').optional().trim(),
];

module.exports = { recordPaymentValidator };
