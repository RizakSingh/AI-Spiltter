const Expense = require('../models/Expense');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { addExpense, editExpense } = require('../services/expenseService');
const { extractReceiptData, extractReceiptItems } = require('../services/ocrService');
const { invalidateSettlementCache } = require('../services/cacheService');
const { emitToGroup } = require('../config/socket');

const createExpense = asyncHandler(async (req, res) => {
  const { groupId, amount, description, category, splitType, splitAmong, paidBy } = req.body;

  const expense = await addExpense(groupId, req.user.id, {
    amount,
    description,
    category,
    splitType,
    splitAmong,
    paidBy,
  });

  res.status(201).json({ success: true, data: expense });
});

const updateExpense = asyncHandler(async (req, res) => {
  const { amount, description, category, splitType, splitAmong } = req.body;

  const expense = await editExpense(req.params.expenseId, req.user.id, {
    amount,
    description,
    category,
    splitType,
    splitAmong,
  });

  res.json({ success: true, data: expense });
});

// Paginated expense history - important for scaling as groups accumulate expenses.
const listGroupExpenses = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 20, 100);

  const query = { group: groupId };
  if (req.query.category && req.query.category !== 'all') {
    query.category = req.query.category;
  }
  if (req.query.search) {
    const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.description = { $regex: escaped, $options: 'i' };
  }

  const [expenses, total] = await Promise.all([
    Expense.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('paidBy', 'name email'),
    Expense.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: expenses,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.expenseId);
  if (!expense) throw new ApiError(404, 'Expense not found');

  if (expense.paidBy.toString() !== req.user.id) {
    throw new ApiError(403, 'Only the payer can delete this expense');
  }

  const groupId = expense.group.toString();
  await expense.deleteOne();
  await invalidateSettlementCache(groupId);

  emitToGroup(groupId, 'expense:deleted', { expenseId: expense._id });

  res.json({ success: true, message: 'Expense deleted' });
});

// Receipt upload -> optional AI extraction of amount/category (stubs out
// gracefully if no API key is configured, per ocrService).
const scanReceipt = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No receipt image uploaded');

  const base64 = req.file.buffer.toString('base64');
  const extracted = await extractReceiptData(base64, req.file.mimetype);

  res.json({
    success: true,
    data: extracted || { message: 'OCR not configured; enter details manually' },
  });
});

// Itemized bill upload -> line items the frontend can assign to members
// individually ("who had what"), instead of one equal/exact guess.
const parseReceiptItems = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No receipt image uploaded');

  const base64 = req.file.buffer.toString('base64');
  const extracted = await extractReceiptItems(base64, req.file.mimetype);

  res.json({
    success: true,
    data: extracted || { message: 'Itemized scanning not configured; enter items manually', items: [] },
  });
});

module.exports = {
  createExpense,
  updateExpense,
  listGroupExpenses,
  deleteExpense,
  scanReceipt,
  parseReceiptItems,
};
