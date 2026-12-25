import { describe, expect, it } from 'vitest';
import { currencySchema, minorUnitDigits } from './currency.ts';

describe('currencySchema', () => {
  it('lists each currency once', () => {
    expect(new Set(currencySchema.options).size).toBe(currencySchema.options.length);
  });

  it.each(['usd', 'US', 'XXX', 'XAU', 'CLF', 'BGN', ''])('rejects %j', (code) => {
    expect(currencySchema.safeParse(code).success).toBe(false);
  });
});

describe('minorUnitDigits', () => {
  it.each([
    ['JPY', 0],
    ['USD', 2],
    ['EGP', 2],
    ['AED', 2],
    ['BHD', 3],
    ['KWD', 3],
  ] as const)('%s has %i digits', (currency, digits) => {
    expect(minorUnitDigits(currency)).toBe(digits);
  });

  it.each([
    ['HUF', 2],
    ['IDR', 2],
    ['IQD', 3],
  ] as const)('%s follows ISO 4217, where Intl says 0', (currency, digits) => {
    const intl = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions();
    expect(intl.maximumFractionDigits).toBe(0);
    expect(minorUnitDigits(currency)).toBe(digits);
  });
});
