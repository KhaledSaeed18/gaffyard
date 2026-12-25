import { describe, expect, it } from 'vitest';
import { addMoney, formatMoney } from './money';

describe('addMoney', () => {
  it('adds minor units of one currency', () => {
    expect(addMoney({ amount: 150, currency: 'USD' }, { amount: 50, currency: 'USD' })).toEqual({
      amount: 200,
      currency: 'USD',
    });
  });

  it('refuses to add different currencies', () => {
    expect(() => addMoney({ amount: 1, currency: 'USD' }, { amount: 1, currency: 'EGP' })).toThrow(
      RangeError,
    );
  });
});

describe('formatMoney', () => {
  it('uses the minor-unit digits of the currency', () => {
    expect(formatMoney({ amount: 12345, currency: 'USD' }, 'en-US')).toBe('$123.45');
    expect(formatMoney({ amount: 12345, currency: 'JPY' }, 'en-US')).toBe('¥12,345');
  });
});
