import { describe, expect, expectTypeOf, it } from 'vitest';
import type { Currency } from './currency.ts';
import { type Money, moneySchema } from './money.ts';

describe('moneySchema', () => {
  it.each([0, 1, -12_345, Number.MAX_SAFE_INTEGER])('accepts %d minor units', (amount) => {
    expect(moneySchema.parse({ amount, currency: 'USD' })).toEqual({ amount, currency: 'USD' });
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1, '100', null])(
    'rejects the amount %j',
    (amount) => {
      expect(moneySchema.safeParse({ amount, currency: 'USD' }).success).toBe(false);
    },
  );

  it('rejects an unknown currency', () => {
    expect(moneySchema.safeParse({ amount: 1, currency: 'ABC' }).success).toBe(false);
  });

  it('is read-only and typed by currency', () => {
    expectTypeOf<Money>().toEqualTypeOf<{ readonly amount: number; readonly currency: Currency }>();
  });
});
