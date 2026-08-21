const { resolveSplit } = require('../src/services/expenseService');

describe('Expense split resolution', () => {
  test('equal split divides amount evenly', () => {
    const result = resolveSplit(100, 'equal', [{ user: 'A' }, { user: 'B' }]);
    expect(result[0].share).toBe(50);
    expect(result[1].share).toBe(50);
  });

  test('percentage split converts percentages to amounts', () => {
    const result = resolveSplit(200, 'percentage', [
      { user: 'A', share: 70 },
      { user: 'B', share: 30 },
    ]);
    expect(result[0].share).toBe(140);
    expect(result[1].share).toBe(60);
  });

  test('percentage split rejects totals that are not 100', () => {
    expect(() =>
      resolveSplit(200, 'percentage', [
        { user: 'A', share: 70 },
        { user: 'B', share: 20 },
      ])
    ).toThrow();
  });

  test('exact split passes shares through unchanged when they total the amount', () => {
    const result = resolveSplit(150, 'exact', [
      { user: 'A', share: 100 },
      { user: 'B', share: 50 },
    ]);
    expect(result).toEqual([
      { user: 'A', share: 100 },
      { user: 'B', share: 50 },
    ]);
  });

  test('exact split rejects shares that do not total the amount', () => {
    expect(() =>
      resolveSplit(150, 'exact', [
        { user: 'A', share: 100 },
        { user: 'B', share: 40 },
      ])
    ).toThrow(/must add up to the total amount/i);
  });
});
