const Expense = require('../models/Expense');
const Payment = require('../models/Payment');
const { calculateSettlement } = require('./settlementService');

// A recorded payment is mathematically a degenerate expense - paid entirely
// by one person for the benefit of one other person - so it plugs into the
// existing debt-simplification algorithm with zero special-casing.
function paymentsAsPseudoExpenses(payments) {
  return payments.map((p) => ({
    paidBy: p.from,
    amount: p.amount,
    splitAmong: [{ user: p.to, share: p.amount }],
  }));
}

async function getGroupSettlement(groupId) {
  const [expenses, payments] = await Promise.all([
    Expense.find({ group: groupId }),
    Payment.find({ group: groupId }),
  ]);

  return calculateSettlement([...expenses, ...paymentsAsPseudoExpenses(payments)]);
}

module.exports = { getGroupSettlement, paymentsAsPseudoExpenses };
