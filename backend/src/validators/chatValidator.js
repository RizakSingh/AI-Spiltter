const { body } = require('express-validator');

const sendMessageValidator = [
  body('message').trim().notEmpty().withMessage('message is required').isLength({ max: 2000 }),
  body('history').optional().isArray({ max: 20 }),
];

module.exports = { sendMessageValidator };
