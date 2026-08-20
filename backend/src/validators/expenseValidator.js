const { body } = require('express-validator');

const createExpenseValidator = [
  body('groupId').notEmpty().withMessage('groupId is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('splitType').optional().isIn(['equal', 'percentage', 'exact']),
  body('category')
    .optional()
    .isIn(['food', 'travel', 'utilities', 'rent', 'entertainment', 'other']),
  body('splitAmong').isArray({ min: 1 }).withMessage('splitAmong must be a non-empty array'),
];

const updateExpenseValidator = [
  body('amount').optional().isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
  body('splitType').optional().isIn(['equal', 'percentage', 'exact']),
  body('category')
    .optional()
    .isIn(['food', 'travel', 'utilities', 'rent', 'entertainment', 'other']),
  body('splitAmong').optional().isArray({ min: 1 }).withMessage('splitAmong must be a non-empty array'),
];

module.exports = { createExpenseValidator, updateExpenseValidator };
