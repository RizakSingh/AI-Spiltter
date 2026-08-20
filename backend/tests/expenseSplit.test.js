// Note: this tests the pure split-resolution logic pattern used in
// expenseController.resolveSplit (re-implemented here for isolated testing
// since it's not exported - in a real repo you'd extract it into a service).

function resolveSplit(amount, splitType, splitAmong) {
  if (splitType === 'percentage') {
    const totalPct = splitAmong.reduce((sum, s) => sum + s.share, 0);
    if (Math.abs(totalPct - 100) > 0.01) throw new Error('must total 100');
    return splitAmong.map((s) => ({
      user: s.user,
      share: Math.round(((s.share / 100) * amount) * 100) / 100,
    }));
  }
  const perHead = Math.round((amount / splitAmong.length) * 100) / 100;
  return splitAmong.map((s) => ({ user: s.user, share: perHead }));
}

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
});
