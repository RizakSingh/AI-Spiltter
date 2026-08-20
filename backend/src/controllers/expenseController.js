const Expense = require('../models/Expense');
const Group = require('../models/Group');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { invalidateSettlementCache } = require('../services/cacheService');
const { extractReceiptData } = require('../services/ocrService');

// Normalizes whatever split input the client sends into a concrete
// { user, share } list depending on splitType.
function resolveSplit(amount, splitType, splitAmong) {
  if (splitType === 'exact') {
    const total = splitAmong.reduce((sum, s) => sum + s.share, 0);
    if (Math.abs(total - amount) > 0.01) {
      throw new ApiError(400, 'Exact split shares must add up to the total amount');
    }
    return splitAmong;
  }

  if (splitType === 'percentage') {
    const totalPct = splitAmong.reduce((sum, s) => sum + s.share, 0);
    if (Math.abs(totalPct - 100) > 0.01) {
      throw new ApiError(400, 'Percentage splits must add up to 100');
    }
    return splitAmong.map((s) => ({
      user: s.user,
      share: Math.round(((s.share / 100) * amount) * 100) / 100,
    }));
  }

  // equal split
  const perHead = Math.round((amount / splitAmong.length) * 100) / 100;
  return splitAmong.map((s) => ({ user: s.user, share: perHead }));
}

const createExpense = asyncHandler(async (req, res) => {
  const { groupId, amount, description, category, splitType = 'equal', splitAmong, paidBy } = req.body;

  const group = await Group.findById(groupId);
  if (!group) throw new ApiError(404, 'Group not found');

  const isMember = group.members.some((m) => m.toString() === req.user.id);
  if (!isMember) throw new ApiError(403, 'You are not a member of this group');

  const resolvedSplit = resolveSplit(amount, splitType, splitAmong);

  const expense = await Expense.create({
    group: groupId,
    paidBy: paidBy || req.user.id,
    amount,
    description,
    category,
    splitType,
    splitAmong: resolvedSplit,
  });

  await invalidateSettlementCache(groupId);

  res.status(201).json({ success: true, data: expense });
});

// Paginated expense history - important for scaling as groups accumulate expenses.
const listGroupExpenses = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Number(req.query.limit) || 20, 100);

  const [expenses, total] = await Promise.all([
    Expense.find({ group: groupId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('paidBy', 'name email'),
    Expense.countDocuments({ group: groupId }),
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

  await expense.deleteOne();
  await invalidateSettlementCache(expense.group.toString());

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

module.exports = { createExpense, listGroupExpenses, deleteExpense, scanReceipt };
