import type { Money } from '@gaffyard/contracts/money';
import {
  isRentalLine,
  type LineKind,
  PriceError,
  priceErrorCode,
  refuseNegativePrice,
} from './line-price.ts';
import {
  addMoney,
  allocateMoney,
  compareMoney,
  minorUnits,
  multiplyMoney,
  roundingMode,
  subtractMoney,
} from './money.ts';

/*
 * Discounts of lines and of an order (doc 02, section 5, rules 8, 9 and 12). Those of the lines come first,
 * and the order discount is taken from what they leave of the rental lines.
 */

/** 100 %. A percentage is a whole number of hundredths of a percent, so 7.5 % is 750. */
export const fullPercentage = 10_000;

export const discountKind = { percentage: 'percentage', amount: 'amount' } as const;

export type Discount =
  | { readonly kind: typeof discountKind.percentage; readonly percentage: number }
  | { readonly kind: typeof discountKind.amount; readonly amount: Money };

export interface DiscountableLine {
  readonly kind: LineKind;
  /** For all units, before any discount, as `line-price.ts` gives it. */
  readonly price: Money;
  readonly discount: Discount | null;
}

export interface DiscountableOrder {
  readonly currency: Money['currency'];
  /** As they stand on the document, because the first of two equal lines gets a unit that is left over. */
  readonly lines: readonly DiscountableLine[];
  readonly discount: Discount | null;
}

interface DiscountedLine {
  readonly price: Money;
  readonly lineDiscount: Money;
  /** Its share of the order discount. Always zero on a line that is not for rented gear. */
  readonly orderDiscount: Money;
  /** What is left after both. Damage waiver and tax are taken from this. */
  readonly remaining: Money;
}

export interface DiscountedOrder {
  readonly lines: readonly DiscountedLine[];
  /** The shares of the lines add up to it exactly. */
  readonly orderDiscount: Money;
  /** What is left of all lines, before damage waiver and tax. */
  readonly total: Money;
}

export function discountOrder({ currency, lines, discount }: DiscountableOrder): DiscountedOrder {
  const zero: Money = { amount: 0, currency };
  const add = (sum: Money, money: Money) => addMoney(sum, money);
  const discounted = lines.map(({ kind, price, discount: ofLine }) => {
    refuseNegativePrice(price);
    const lineDiscount = discountOf(price, ofLine);
    const left = subtractMoney(price, lineDiscount);
    return { price, lineDiscount, left, base: isRentalLine(kind) ? left : zero };
  });
  const bases = discounted.map(({ base }) => base);
  const base = bases.reduce(add, zero);
  const orderDiscount = discountOf(base, discount);
  // Without anything to take a share from, no line has one.
  const shares =
    base.amount === 0
      ? []
      : allocateMoney(
          orderDiscount,
          bases.map(({ amount }) => amount),
        );
  const result = discounted.map(({ price, lineDiscount, left }, index) => {
    const share = shares[index] ?? zero;
    return { price, lineDiscount, orderDiscount: share, remaining: subtractMoney(left, share) };
  });
  return {
    lines: result,
    orderDiscount,
    total: result.map(({ remaining }) => remaining).reduce(add, zero),
  };
}

/**
 * Whether all discounts on the rental lines together are more than this percentage of their price. Exactly
 * as much is not above it. They are compared before they are rounded: 20 % of 33.33 is 6.67 on the
 * document, which is more than a fifth, and still 20 %.
 */
export function isAboveCeiling(order: DiscountableOrder, ceiling: number): boolean {
  refusePercentage(ceiling);
  // Refuses an order that has no price.
  discountOrder(order);
  const rentals = order.lines.filter(({ kind }) => isRentalLine(kind));
  const price = rentals.reduce((sum, line) => sum + minorUnits(line.price), 0n);
  const ofLines = rentals.reduce(
    (sum, line) => sum + exactDiscount(minorUnits(line.price), 1n, line.discount),
    0n,
  );
  const ofOrder = exactDiscount(price * full - ofLines, full, order.discount);
  return ofLines * full + ofOrder > price * BigInt(ceiling) * full;
}

const full = BigInt(fullPercentage);

/** A price in parts of a minor unit, and its discount in parts that are `full` times smaller. */
function exactDiscount(price: bigint, partsOfUnit: bigint, discount: Discount | null): bigint {
  switch (discount?.kind) {
    case undefined:
      return 0n;
    case discountKind.percentage:
      return price * BigInt(discount.percentage);
    case discountKind.amount:
      return minorUnits(discount.amount) * partsOfUnit * full;
  }
}

/** Rounded once, half to even. More than the price is refused and not cut, because it is a mistake. */
function discountOf(price: Money, discount: Discount | null): Money {
  switch (discount?.kind) {
    case undefined:
      return { ...price, amount: 0 };
    case discountKind.percentage: {
      refusePercentage(discount.percentage);
      const share = { numerator: discount.percentage, denominator: fullPercentage };
      return multiplyMoney(price, share, roundingMode.halfEven);
    }
    case discountKind.amount:
      if (minorUnits(discount.amount) < 0n) {
        throw new PriceError(
          priceErrorCode.negativeDiscount,
          `A discount is not below zero, got ${discount.amount.amount} minor units`,
        );
      }
      if (compareMoney(discount.amount, price) > 0) {
        throw new PriceError(
          priceErrorCode.discountAbovePrice,
          `A discount of ${discount.amount.amount} minor units is more than the ${price.amount} that it is taken from`,
        );
      }
      return discount.amount;
  }
}

function refusePercentage(percentage: number): void {
  if (!Number.isInteger(percentage) || percentage < 0 || percentage > fullPercentage) {
    throw new PriceError(
      priceErrorCode.invalidPercentage,
      `A percentage is a whole number of hundredths of a percent from 0 to ${fullPercentage}, got ${percentage}`,
    );
  }
}
