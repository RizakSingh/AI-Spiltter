const { calculateSettlement } = require('../src/services/settlementService');

describe('Settlement Algorithm', () => {
  test('produces minimum transactions for a 3-person group', () => {
    // A paid 300, split equally among A, B, C (100 each)
    // B paid 150, split equally among A, B, C (50 each)
    const expenses = [
      {
        paidBy: 'A',
        amount: 300,
        splitAmong: [
          { user: 'A', share: 100 },
          { user: 'B', share: 100 },
          { user: 'C', share: 100 },
        ],
      },
      {
        paidBy: 'B',
        amount: 150,
        splitAmong: [
          { user: 'A', share: 50 },
          { user: 'B', share: 50 },
          { user: 'C', share: 50 },
        ],
      },
    ];

    const { transactions, balances } = calculateSettlement(expenses);

    // A paid 300, owes 150 total -> net +150
    // B paid 150, owes 150 total -> net 0
    // C paid 0, owes 150 total -> net -150
    expect(balances.A).toBeCloseTo(150);
    expect(balances.B).toBeCloseTo(0);
    expect(balances.C).toBeCloseTo(-150);

    // Should collapse to a single transaction: C -> A, 150
    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({ from: 'C', to: 'A', amount: 150 });
  });

  test('handles a fully settled group with zero transactions', () => {
    const expenses = [
      {
        paidBy: 'A',
        amount: 100,
        splitAmong: [
          { user: 'A', share: 50 },
          { user: 'B', share: 50 },
        ],
      },
      {
        paidBy: 'B',
        amount: 100,
        splitAmong: [
          { user: 'A', share: 50 },
          { user: 'B', share: 50 },
        ],
      },
    ];

    const { transactions } = calculateSettlement(expenses);
    expect(transactions).toHaveLength(0);
  });
});
