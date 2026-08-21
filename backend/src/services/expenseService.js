const Expense = require('../models/Expense');
const Group = require('../models/Group');
const ApiError = require('../utils/apiError');
const { isMember } = require('../utils/membership');
const { invalidateSettlementCache } = require('./cacheService');
const { emitToGroup } = require('../config/socket');

// Normalizes whatever split input the client sends into a concrete
// { user, share } list depending on splitType. Shared by the REST controller
// and the AI assistant tool executor so both paths enforce the same rules.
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

async function addExpense(groupId, actingUserId, { amount, description, category, splitType = 'equal', splitAmong, paidBy }) {
  const group = await Group.findById(groupId);
  if (!group) throw new ApiError(404, 'Group not found');

  if (!isMember(group.members, actingUserId)) throw new ApiError(403, 'You are not a member of this group');

  const resolvedSplit = resolveSplit(amount, splitType, splitAmong);

  const expense = await Expense.create({
    group: groupId,
    paidBy: paidBy || actingUserId,
    amount,
    description,
    category,
    splitType,
    splitAmong: resolvedSplit,
  });

  await invalidateSettlementCache(groupId);
  await expense.populate('paidBy', 'name email');
  emitToGroup(groupId, 'expense:created', expense);
  return expense;
}

async function editExpense(expenseId, actingUserId, { amount, description, category, splitType, splitAmong }) {
  const expense = await Expense.findById(expenseId);
  if (!expense) throw new ApiError(404, 'Expense not found');
  if (expense.paidBy.toString() !== actingUserId) {
    throw new ApiError(403, 'Only the payer can edit this expense');
  }

  const nextAmount = amount ?? expense.amount;
  const nextSplitType = splitType || expense.splitType;

  expense.amount = nextAmount;
  if (description) expense.description = description;
  if (category) expense.category = category;
  expense.splitType = nextSplitType;
  if (splitAmong) {
    expense.splitAmong = resolveSplit(nextAmount, nextSplitType, splitAmong);
  } else if (amount) {
    // Amount changed but split wasn't resent - re-derive shares for the existing members.
    expense.splitAmong = resolveSplit(
      nextAmount,
      nextSplitType,
      expense.splitAmong.map((s) => ({ user: s.user, share: s.share }))
    );
  }

  await expense.save();
  await invalidateSettlementCache(expense.group.toString());
  await expense.populate('paidBy', 'name email');
  emitToGroup(expense.group.toString(), 'expense:updated', expense);
  return expense;
}

module.exports = { resolveSplit, addExpense, editExpense };
