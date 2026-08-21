const express = require('express');
const multer = require('multer');
const {
  createExpense,
  updateExpense,
  listGroupExpenses,
  deleteExpense,
  scanReceipt,
  parseReceiptItems,
} = require('../controllers/expenseController');
const { createExpenseValidator, updateExpenseValidator } = require('../validators/expenseValidator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed'));
    }
    cb(null, true);
  },
});

const router = express.Router();
router.use(protect);

router.post('/', createExpenseValidator, validate, createExpense);
router.get('/group/:groupId', listGroupExpenses);
router.patch('/:expenseId', updateExpenseValidator, validate, updateExpense);
router.delete('/:expenseId', deleteExpense);
router.post('/scan-receipt', upload.single('receipt'), scanReceipt);
router.post('/parse-receipt-items', upload.single('receipt'), parseReceiptItems);

module.exports = router;
