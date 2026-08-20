const express = require('express');
const { getSettlement } = require('../controllers/settlementController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/:groupId', getSettlement);

module.exports = router;
