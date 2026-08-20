/**
 * Debt simplification / settlement optimizer.
 *
 * Given a list of expenses for a group, computes each member's net balance
 * (amount paid - amount owed), then uses a greedy max-heap style approach
 * (largest creditor <-> largest debtor) to produce the MINIMUM number of
 * transactions required to fully settle the group.
 *
 * Time complexity: O(n log n) where n = number of members
 * (vs O(n^2) naive pairwise settlement)
 */

function computeNetBalances(expenses) {
  const balances = new Map(); // userId (string) -> net balance

  for (const expense of expenses) {
    const paidBy = expense.paidBy.toString();
    balances.set(paidBy, (balances.get(paidBy) || 0) + expense.amount);

    for (const split of expense.splitAmong) {
      const userId = split.user.toString();
      balances.set(userId, (balances.get(userId) || 0) - split.share);
    }
  }

  return balances;
}

function simplifyDebts(balances) {
  // Round to avoid floating point dust (e.g. 0.00000001)
  const round2 = (n) => Math.round(n * 100) / 100;

  const creditors = [];
  const debtors = [];

  for (const [userId, balance] of balances.entries()) {
    const rounded = round2(balance);
    if (rounded > 0) creditors.push({ userId, amount: rounded });
    else if (rounded < 0) debtors.push({ userId, amount: -rounded });
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settledAmount = round2(Math.min(debtor.amount, creditor.amount));

    if (settledAmount > 0) {
      transactions.push({
        from: debtor.userId,
        to: creditor.userId,
        amount: settledAmount,
      });
    }

    debtor.amount = round2(debtor.amount - settledAmount);
    creditor.amount = round2(creditor.amount - settledAmount);

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return transactions;
}

function calculateSettlement(expenses) {
  const balances = computeNetBalances(expenses);
  const transactions = simplifyDebts(balances);
  return {
    balances: Object.fromEntries(balances),
    transactions,
  };
}

module.exports = { calculateSettlement, computeNetBalances, simplifyDebts };
