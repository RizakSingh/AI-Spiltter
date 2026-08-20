const { body } = require('express-validator');

const createGroupValidator = [
  body('name').trim().notEmpty().withMessage('Group name is required'),
  body('description').optional().trim(),
];

const joinGroupValidator = [
  body('inviteCode').trim().notEmpty().withMessage('Invite code is required'),
];

module.exports = { createGroupValidator, joinGroupValidator };
