const express = require('express');
const { sendMessage } = require('../controllers/chatController');
const { sendMessageValidator } = require('../validators/chatValidator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');
const { chatLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
router.use(protect);

router.post('/:groupId', chatLimiter, sendMessageValidator, validate, sendMessage);

module.exports = router;
