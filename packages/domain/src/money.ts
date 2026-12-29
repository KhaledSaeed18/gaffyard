import type { Money } from '@gaffyard/contracts/money';

export const moneyErrorCode = {
  currencyMismatch: 'currency_mismatch',
  amountNotInteger: 'amount_not_integer',
  amountOutOfRange: 'amount_out_of_range',
  invalidFactor: 'invalid_factor',
  invalidWeights: 'invalid_weights',
} as const;

type MoneyErrorCode = (typeof moneyErrorCode)[keyof typeof moneyErrorCode];

/** Thrown when a money operation has no correct answer. Callers branch on `code` (rule D8). */
export class MoneyError extends Error {
  override readonly name = 'MoneyError';
  readonly code: MoneyErrorCode;

  constructor(code: MoneyErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** What to do with a result between two minor units. */
export const roundingMode = {
  /** Nearest; a tie goes to the even neighbour. The rounding of document lines (doc 02). */
  halfEven: 'half-even',
  /** Nearest; a tie goes away from zero. */
  halfUp: 'half-up',
  /** Toward zero. */
  down: 'down',
  /** Away from zero. */
  up: 'up',
} as const;

type RoundingMode = (typeof roundingMode)[keyof typeof roundingMode];

/** An exact ratio of two integers, so that 7.5 % is `{numerator: 75, denominator: 1000}`. */
interface Factor {
  readonly numerator: number;
  readonly denominator: number;
}

/** Whether a truncated quotient moves one unit away from zero. Only asked when a remainder is left. */
const movesAwayFromZero: Record<
  RoundingMode,
  (quotient: bigint, twiceRemainder: bigint, divisor: bigint) => boolean
> = {
  'half-even': (quotient, twiceRemainder, divisor) =>
    twiceRemainder > divisor || (twiceRemainder === divisor && quotient % 2n !== 0n),
  'half-up': (_quotient, twiceRemainder, divisor) => twiceRemainder >= divisor,
  down: () => false,
  up: () => true,
};

export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return toMoney(minorUnits(a) + minorUnits(b), a.currency);
}

export function subtractMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return toMoney(minorUnits(a) - minorUnits(b), a.currency);
}

/** Negative when `a` is less than `b`, positive when it is greater, zero when they are equal. */
export function compareMoney(a: Money, b: Money): -1 | 0 | 1 {
  assertSameCurrency(a, b);
  const difference = minorUnits(a) - minorUnits(b);
  if (difference === 0n) {
    return 0;
  }
  return difference < 0n ? -1 : 1;
}

/** Multiplies exactly, then rounds once. There is no default mode: each caller states its own. */
export function multiplyMoney(money: Money, factor: Factor, rounding: RoundingMode): Money {
  const { numerator, denominator } = factor;
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new MoneyError(
      moneyErrorCode.invalidFactor,
      `A factor needs an integer numerator and a positive integer denominator, got ${numerator}/${denominator}`,
    );
  }
  const product = minorUnits(money) * BigInt(numerator);
  const divisor = BigInt(denominator);
  const quotient = product / divisor;
  const twiceRemainder = absolute(product % divisor) * 2n;
  const isExact = twiceRemainder === 0n;
  if (isExact || !movesAwayFromZero[rounding](quotient, twiceRemainder, divisor)) {
    return toMoney(quotient, money.currency);
  }
  return toMoney(product < 0n ? quotient - 1n : quotient + 1n, money.currency);
}

/**
 * Splits an amount in proportion to the weights without losing or creating a minor unit: the parts
 * always add up to the original. Units left over go to the largest remainders, of equal ones to the larger
 * weight, and only then to the first. So in another order of the weights, each weight has the same parts.
 */
export function allocateMoney(money: Money, weights: readonly number[]): Money[] {
  const total = weights.reduce((sum, weight) => sum + toWeight(weight), 0n);
  if (total === 0n) {
    throw new MoneyError(moneyErrorCode.invalidWeights, 'At least one weight must be above zero');
  }
  const amount = minorUnits(money);
  const sign = amount < 0n ? -1n : 1n;
  const shares = weights.map((weight, index) => {
    const product = absolute(amount) * BigInt(weight);
    return { index, weight, units: product / total, remainder: product % total };
  });
  const leftover = shares.reduce((rest, share) => rest - share.units, absolute(amount));
  const topUps = new Set(
    shares
      .toSorted(
        (a, b) => Number(b.remainder - a.remainder) || b.weight - a.weight || a.index - b.index,
      )
      .slice(0, Number(leftover))
      .map((share) => share.index),
  );
  return shares.map(({ index, units }) =>
    toMoney(sign * (topUps.has(index) ? units + 1n : units), money.currency),
  );
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new MoneyError(
      moneyErrorCode.currencyMismatch,
      `Cannot combine ${a.currency} with ${b.currency}`,
    );
  }
}

/**
 * The exact count, for a result that is no amount of money, such as whether a share is above a limit. For
 * all else there are the functions above, which know the currency and round.
 */
export function minorUnits({ amount }: Money): bigint {
  if (!Number.isSafeInteger(amount)) {
    throw new MoneyError(
      moneyErrorCode.amountNotInteger,
      `An amount is a safe integer of minor units, got ${amount}`,
    );
  }
  return BigInt(amount);
}

function toMoney(units: bigint, currency: Money['currency']): Money {
  const amount = Number(units);
  if (!Number.isSafeInteger(amount)) {
    throw new MoneyError(
      moneyErrorCode.amountOutOfRange,
      `${units} minor units is outside the range that can be stored exactly`,
    );
  }
  return { amount, currency };
}

function toWeight(weight: number): bigint {
  if (!Number.isSafeInteger(weight) || weight < 0) {
    throw new MoneyError(
      moneyErrorCode.invalidWeights,
      `A weight is an integer of zero or more, got ${weight}`,
    );
  }
  return BigInt(weight);
}

function absolute(value: bigint): bigint {
  return value < 0n ? -value : value;
}
