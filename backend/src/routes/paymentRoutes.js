const express = require('express');
const { createPayment, listGroupPayments, removePayment } = require('../controllers/paymentController');
const { recordPaymentValidator } = require('../validators/paymentValidator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.post('/', recordPaymentValidator, validate, createPayment);
router.get('/group/:groupId', listGroupPayments);
router.delete('/:paymentId', removePayment);

module.exports = router;
