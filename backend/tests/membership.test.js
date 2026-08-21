const { isMember, toIdList } = require('../src/utils/membership');

// A minimal stand-in for a Mongoose ObjectId - all call sites only rely on
// .toString(), never on real ObjectId behavior.
const objectId = (hex) => ({ toString: () => hex });

describe('isMember', () => {
  test('finds a match in a raw (unpopulated) ObjectId array', () => {
    const members = [objectId('a1'), objectId('b2'), objectId('c3')];
    expect(isMember(members, 'b2')).toBe(true);
    expect(isMember(members, 'z9')).toBe(false);
  });

  test('finds a match in a populated subdocument array', () => {
    const members = [
      { _id: objectId('a1'), name: 'Alice' },
      { _id: objectId('b2'), name: 'Bob' },
    ];
    expect(isMember(members, 'a1')).toBe(true);
    expect(isMember(members, 'z9')).toBe(false);
  });

  test('handles a mixed array (defensive - shouldn\'t normally occur)', () => {
    const members = [objectId('a1'), { _id: objectId('b2'), name: 'Bob' }];
    expect(isMember(members, 'a1')).toBe(true);
    expect(isMember(members, 'b2')).toBe(true);
  });

  test('returns false for an empty group', () => {
    expect(isMember([], 'a1')).toBe(false);
  });
});

describe('toIdList', () => {
  test('normalizes raw ObjectIds to string ids', () => {
    const members = [objectId('a1'), objectId('b2')];
    expect(toIdList(members)).toEqual(['a1', 'b2']);
  });

  test('normalizes populated subdocuments to string ids', () => {
    const members = [
      { _id: objectId('a1'), name: 'Alice' },
      { _id: objectId('b2'), name: 'Bob' },
    ];
    expect(toIdList(members)).toEqual(['a1', 'b2']);
  });
});
