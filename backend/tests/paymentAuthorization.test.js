const { assertPaymentAllowed } = require('../src/services/paymentService');

describe('assertPaymentAllowed (settle-up payment authorization)', () => {
  const members = ['alice', 'bob', 'carl'];

  test('allows the payer to record their own payment', () => {
    expect(() => assertPaymentAllowed(members, 'bob', { from: 'bob', to: 'alice' })).not.toThrow();
  });

  test('allows the recipient to confirm a payment on the payer\'s behalf', () => {
    expect(() => assertPaymentAllowed(members, 'alice', { from: 'bob', to: 'alice' })).not.toThrow();
  });

  test('rejects a third member recording a payment between two others', () => {
    expect(() => assertPaymentAllowed(members, 'carl', { from: 'bob', to: 'alice' })).toThrow(
      /only the payer or the recipient/i
    );
  });

  test('rejects a payment to yourself', () => {
    expect(() => assertPaymentAllowed(members, 'bob', { from: 'bob', to: 'bob' })).toThrow(
      /cannot record a payment to yourself/i
    );
  });

  test('rejects when the payer is not a group member', () => {
    expect(() => assertPaymentAllowed(members, 'alice', { from: 'dave', to: 'alice' })).toThrow(
      /must be members of this group/i
    );
  });

  test('rejects when the recipient is not a group member', () => {
    expect(() => assertPaymentAllowed(members, 'bob', { from: 'bob', to: 'dave' })).toThrow(
      /must be members of this group/i
    );
  });
});
