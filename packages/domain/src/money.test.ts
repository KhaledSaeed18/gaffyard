import type { Money } from '@gaffyard/contracts/money';
import { describe, expect, it } from 'vitest';
import {
  addMoney,
  allocateMoney,
  compareMoney,
  MoneyError,
  moneyErrorCode,
  multiplyMoney,
  roundingMode,
  subtractMoney,
} from './money.ts';

const max = Number.MAX_SAFE_INTEGER;
const usd = (amount: number): Money => ({ amount, currency: 'USD' });
const egp = (amount: number): Money => ({ amount, currency: 'EGP' });

/** The mulberry32 generator: numbers from 0 to 1 that depend only on the seed. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function codeOf(operation: () => unknown): string {
  try {
    operation();
  } catch (error) {
    if (error instanceof MoneyError) {
      return error.code;
    }
    throw error;
  }
  return 'did not throw';
}

describe('addMoney and subtractMoney', () => {
  it.each([
    [1050, 250, 1300, 800],
    [0, 0, 0, 0],
    [100, 250, 350, -150],
    [-100, -250, -350, 150],
    [max, 0, max, max],
  ])('%d and %d', (a, b, sum, difference) => {
    expect(addMoney(usd(a), usd(b))).toEqual(usd(sum));
    expect(subtractMoney(usd(a), usd(b))).toEqual(usd(difference));
  });

  it('never returns negative zero', () => {
    expect(addMoney(usd(-0), usd(-0)).amount).toBe(0);
  });

  it('rejects a result that cannot be stored exactly', () => {
    expect(codeOf(() => addMoney(usd(max), usd(1)))).toBe(moneyErrorCode.amountOutOfRange);
    expect(codeOf(() => subtractMoney(usd(-max), usd(1)))).toBe(moneyErrorCode.amountOutOfRange);
  });
});

describe('compareMoney', () => {
  it('orders amounts', () => {
    expect(compareMoney(usd(1), usd(2))).toBe(-1);
    expect(compareMoney(usd(2), usd(2))).toBe(0);
    expect(compareMoney(usd(2), usd(-2))).toBe(1);
    expect([usd(3), usd(-1), usd(2)].toSorted(compareMoney)).toEqual([usd(-1), usd(2), usd(3)]);
  });
});

describe('currency mismatch', () => {
  it.each([
    ['addMoney', addMoney],
    ['subtractMoney', subtractMoney],
    ['compareMoney', compareMoney],
  ])('%s throws a typed error', (_name, operation) => {
    expect(codeOf(() => operation(usd(1), egp(1)))).toBe(moneyErrorCode.currencyMismatch);
  });

  it('names both currencies and is a MoneyError', () => {
    expect(() => addMoney(usd(1), egp(1))).toThrow('Cannot combine USD with EGP');
    expect(new MoneyError(moneyErrorCode.currencyMismatch, '').name).toBe('MoneyError');
  });
});

describe('amounts that are not integers', () => {
  it.each([0.1, Number.NaN, Number.POSITIVE_INFINITY, max + 1])('rejects %d', (amount) => {
    for (const operation of [
      () => addMoney(usd(amount), usd(1)),
      () => subtractMoney(usd(1), usd(amount)),
      () => compareMoney(usd(amount), usd(1)),
      () => multiplyMoney(usd(amount), { numerator: 1, denominator: 1 }, roundingMode.down),
      () => allocateMoney(usd(amount), [1]),
    ]) {
      expect(codeOf(operation)).toBe(moneyErrorCode.amountNotInteger);
    }
  });
});

describe('multiplyMoney', () => {
  // Tenths of a unit, so that each row is amount / 10 before rounding.
  it.each([
    { tenths: 20, halfEven: 2, halfUp: 2, down: 2, up: 2 },
    { tenths: 21, halfEven: 2, halfUp: 2, down: 2, up: 3 },
    { tenths: 25, halfEven: 2, halfUp: 3, down: 2, up: 3 },
    { tenths: 26, halfEven: 3, halfUp: 3, down: 2, up: 3 },
    { tenths: 35, halfEven: 4, halfUp: 4, down: 3, up: 4 },
    { tenths: 5, halfEven: 0, halfUp: 1, down: 0, up: 1 },
    { tenths: 0, halfEven: 0, halfUp: 0, down: 0, up: 0 },
  ])('rounds $tenths tenths in every mode, on both sides of zero', ({ tenths, ...expected }) => {
    const tenth = { numerator: 1, denominator: 10 };
    const minusTenth = { numerator: -1, denominator: 10 };
    for (const mode of ['halfEven', 'halfUp', 'down', 'up'] as const) {
      const negative = expected[mode] === 0 ? 0 : -expected[mode];
      expect(multiplyMoney(usd(tenths), tenth, roundingMode[mode])).toEqual(usd(expected[mode]));
      expect(multiplyMoney(usd(tenths), minusTenth, roundingMode[mode])).toEqual(usd(negative));
      expect(multiplyMoney(usd(-tenths), tenth, roundingMode[mode])).toEqual(usd(negative));
    }
  });

  it('multiplies before it divides, with no float in between', () => {
    const third = { numerator: 1, denominator: 3 };
    expect(multiplyMoney(usd(max), { numerator: max, denominator: max }, 'down')).toEqual(usd(max));
    expect(multiplyMoney(usd(100), third, 'half-even')).toEqual(usd(33));
    // 1.005 * 100 is 100.49999999999999 in floating point.
    expect(multiplyMoney(usd(100), { numerator: 1005, denominator: 1000 }, 'half-up')).toEqual(
      usd(101),
    );
  });

  it.each([
    { numerator: 1, denominator: 0 },
    { numerator: 1, denominator: -2 },
    { numerator: 0.5, denominator: 1 },
    { numerator: 1, denominator: 1.5 },
  ])('rejects the factor $numerator/$denominator', (factor) => {
    expect(codeOf(() => multiplyMoney(usd(1), factor, 'down'))).toBe(moneyErrorCode.invalidFactor);
  });

  it('rejects a result that cannot be stored exactly', () => {
    const double = { numerator: 2, denominator: 1 };
    expect(codeOf(() => multiplyMoney(usd(max), double, 'down'))).toBe(
      moneyErrorCode.amountOutOfRange,
    );
  });
});

describe('allocateMoney', () => {
  it.each([
    [100, [1, 1, 1], [34, 33, 33]],
    [101, [1, 1, 1], [34, 34, 33]],
    [-100, [1, 1, 1], [-34, -33, -33]],
    [100, [0, 1, 0], [0, 100, 0]],
    // Both lose half a unit: it goes to the larger weight, wherever that stands.
    [5, [3, 7], [1, 4]],
    [5, [7, 3], [4, 1]],
    [4, [1, 3, 1, 3], [0, 2, 0, 2]],
    [10, [1, 2, 6], [1, 2, 7]],
    [1, [1, 5, 1], [0, 1, 0]],
    [0, [1, 2], [0, 0]],
    [7, [4], [7]],
  ])('splits %d by %j', (amount, weights, parts) => {
    expect(allocateMoney(usd(amount), weights)).toEqual(parts.map(usd));
  });

  it('always adds up to the original, and each part is within one unit of its exact share', () => {
    const weights = [3, 0, 11, 7, 1];
    const total = 22;
    for (let amount = -250; amount <= 250; amount += 1) {
      const parts = allocateMoney(usd(amount), weights);
      expect(parts.reduce(addMoney)).toEqual(usd(amount));
      for (const [index, part] of parts.entries()) {
        const exact = (amount * (weights[index] ?? 0)) / total;
        expect(Math.abs(part.amount - exact)).toBeLessThan(1);
      }
    }
  });

  it.each([
    [max, [1, 1, 1]],
    [-max, [1, 1, 1]],
    [max, [max, max - 1, 1]],
    [-max, [max, max, max]],
    [1, [max, max]],
  ])('splits %d by %j without losing a unit', (amount, weights) => {
    expect(allocateMoney(usd(amount), weights).reduce(addMoney)).toEqual(usd(amount));
  });

  it('adds up and stays within one unit of each exact share for 2,000 random cases, the same on every run', () => {
    const random = seededRandom(20_261_225);
    for (let run = 0; run < 2_000; run += 1) {
      const scale = random() < 0.5 ? 1_000 : max;
      const amount = Math.trunc((random() * 2 - 1) * scale);
      const weights = Array.from({ length: 1 + Math.trunc(random() * 12) }, () =>
        random() < 0.2 ? 0 : Math.trunc(random() * scale),
      );
      weights.push(1);
      const total = weights.reduce((sum, weight) => sum + BigInt(weight), 0n);
      const parts = allocateMoney(usd(amount), weights);
      expect(parts.reduce(addMoney), `${amount} by ${weights}`).toEqual(usd(amount));
      for (const [index, weight] of weights.entries()) {
        const share = parts[index]?.amount ?? Number.NaN;
        if (weight === 0) {
          expect(share).toBe(0);
        }
        // Less than one unit away from the exact share, compared without dividing.
        const difference = BigInt(share) * total - BigInt(amount) * BigInt(weight);
        expect(difference < total && -difference < total, `${amount} by ${weights}`).toBe(true);
      }
    }
  });

  it.each([[[]], [[0, 0]], [[1, -1]], [[0.5, 0.5]], [[Number.NaN]]])(
    'rejects the weights %j',
    (weights) => {
      expect(codeOf(() => allocateMoney(usd(1), weights))).toBe(moneyErrorCode.invalidWeights);
    },
  );
});
