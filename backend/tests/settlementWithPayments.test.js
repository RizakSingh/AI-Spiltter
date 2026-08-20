const { calculateSettlement } = require('../src/services/settlementService');
const { paymentsAsPseudoExpenses } = require('../src/services/financeService');

describe('Settling up with recorded payments', () => {
  test('a recorded payment cancels out the exact debt it settles', () => {
    // A paid 200 for a dinner split equally between A and B -> B owes A 100.
    const expenses = [
      {
        paidBy: 'A',
        amount: 200,
        splitAmong: [
          { user: 'A', share: 100 },
          { user: 'B', share: 100 },
        ],
      },
    ];

    // B then actually hands A 100 in cash and it gets recorded as a payment.
    const payments = [{ from: 'B', to: 'A', amount: 100 }];

    const { transactions, balances } = calculateSettlement([
      ...expenses,
      ...paymentsAsPseudoExpenses(payments),
    ]);

    expect(balances.A).toBeCloseTo(0);
    expect(balances.B).toBeCloseTo(0);
    expect(transactions).toHaveLength(0);
  });

  test('a partial payment leaves the remaining balance to settle', () => {
    const expenses = [
      {
        paidBy: 'A',
        amount: 300,
        splitAmong: [
          { user: 'A', share: 150 },
          { user: 'B', share: 150 },
        ],
      },
    ];

    const payments = [{ from: 'B', to: 'A', amount: 50 }];

    const { transactions } = calculateSettlement([...expenses, ...paymentsAsPseudoExpenses(payments)]);

    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({ from: 'B', to: 'A', amount: 100 });
  });
});
