import type { Money } from '@gaffyard/contracts/money';
import {
  isRentalLine,
  type LineKind,
  refuseMissingAmount,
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
import { fullPercentage, type Percentage, refusePercentage } from './percentage.ts';
import { PriceError, type PricePlace, priceErrorCode } from './price-error.ts';

/*
 * Discounts of lines and of an order (doc 02, section 5, rules 8, 9 and 12). Those of the lines come first,
 * and the order discount is taken from what they leave of the rental lines.
 */

export const discountKind = { percentage: 'percentage', amount: 'amount' } as const;

/** An amount is for all units of a line together, as its price is, and not for each unit. */
export type Discount =
  | { readonly kind: typeof discountKind.percentage; readonly percentage: Percentage }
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
  readonly kind: LineKind;
  readonly price: Money;
  readonly lineDiscount: Money;
  /** Always zero on a line that is not for rented gear. Kept on the line, and never shared out again. */
  readonly orderDiscountShare: Money;
  /** What is left after both. Tax is taken from this. */
  readonly remaining: Money;
}

export interface DiscountedOrder {
  readonly lines: readonly DiscountedLine[];
  /** The shares of the lines add up to it exactly. */
  readonly orderDiscount: Money;
  /** What is left of the rental lines. The damage waiver is taken from this. */
  readonly rentalTotal: Money;
  /** What is left of all lines, before damage waiver and tax. */
  readonly total: Money;
}

export function discountOrder({ currency, lines, discount }: DiscountableOrder): DiscountedOrder {
  const zero: Money = { amount: 0, currency };
  const add = (sum: Money, money: Money) => addMoney(sum, money);
  const discounted = lines.map(({ kind, price, discount: ofLine }, index) => {
    const place: PricePlace = { on: 'line', index };
    const isRental = isRentalLine(kind, place);
    refuseNegativePrice(price, place);
    const lineDiscount = discountOf(price, ofLine, place);
    const left = subtractMoney(price, lineDiscount);
    return { kind, price, lineDiscount, left, base: isRental ? left : zero };
  });
  const bases = discounted.map(({ base }) => base);
  const base = bases.reduce(add, zero);
  const orderDiscount = discountOf(base, discount, { on: 'order' });
  // Without anything to take a share from, no line has one.
  const shares =
    base.amount === 0
      ? []
      : allocateMoney(
          orderDiscount,
          bases.map(({ amount }) => amount),
        );
  const result = discounted.map(({ kind, price, lineDiscount, left }, index): DiscountedLine => {
    const orderDiscountShare = shares[index] ?? zero;
    const remaining = subtractMoney(left, orderDiscountShare);
    return { kind, price, lineDiscount, orderDiscountShare, remaining };
  });
  return {
    lines: result,
    orderDiscount,
    rentalTotal: subtractMoney(base, orderDiscount),
    total: result.map(({ remaining }) => remaining).reduce(add, zero),
  };
}

/**
 * Whether all discounts on the rental lines together are more than this percentage of their price. Exactly
 * as much is not above it. They are above it only when they are so twice: as the document shows them, and
 * before they are rounded. By the first alone, 20 % of 33.33 would be too much, because it is 6.67 on the
 * document. By the second alone, 10 % of 33.25 and 3.33 would be, though the document shows 20 %.
 */
export function isAboveCeiling(order: DiscountableOrder, ceiling: Percentage): boolean {
  refusePercentage(ceiling);
  const { lines, orderDiscount } = discountOrder(order);
  const shown = lines
    .filter(({ kind }) => isRentalLine(kind))
    .reduce((sum, { lineDiscount }) => sum + minorUnits(lineDiscount), minorUnits(orderDiscount));
  const rentals = order.lines.filter(({ kind }) => isRentalLine(kind));
  const price = rentals.reduce((sum, line) => sum + minorUnits(line.price), 0n);
  const ofLines = rentals.reduce(
    (sum, line) => sum + exactDiscount(minorUnits(line.price), 1n, line.discount),
    0n,
  );
  const exact = ofLines * full + exactDiscount(price * full - ofLines, full, order.discount);
  const limit = price * BigInt(ceiling.hundredthsOfPercent);
  return shown * full > limit && exact > limit * full;
}

const full = BigInt(fullPercentage.hundredthsOfPercent);

/** A price in parts of a minor unit, and its discount in parts that are `full` times smaller. */
function exactDiscount(price: bigint, partsOfUnit: bigint, discount: Discount | null): bigint {
  switch (discount?.kind) {
    case undefined:
      return 0n;
    case discountKind.percentage:
      return price * BigInt(discount.percentage.hundredthsOfPercent);
    case discountKind.amount:
      return minorUnits(discount.amount) * partsOfUnit * full;
  }
}

/** Rounded once, half to even. More than the price is refused and not cut, because it is a mistake. */
function discountOf(price: Money, discount: Discount | null, place: PricePlace): Money {
  if (!discount) {
    return { ...price, amount: 0 };
  }
  switch (discount.kind) {
    case discountKind.percentage: {
      refusePercentage(discount.percentage, place);
      const share = {
        numerator: discount.percentage.hundredthsOfPercent,
        denominator: fullPercentage.hundredthsOfPercent,
      };
      return multiplyMoney(price, share, roundingMode.halfEven);
    }
    case discountKind.amount:
      refuseMissingAmount(discount.amount, place);
      if (minorUnits(discount.amount) < 0n) {
        throw new PriceError(
          priceErrorCode.negativeDiscount,
          `A discount is not below zero, got ${discount.amount.amount} minor units`,
          place,
        );
      }
      if (compareMoney(discount.amount, price) > 0) {
        throw new PriceError(
          priceErrorCode.discountAbovePrice,
          `A discount of ${discount.amount.amount} minor units is more than the ${price.amount} that it is taken from`,
          place,
        );
      }
      return discount.amount;
    default:
      discount satisfies never;
      throw new PriceError(
        priceErrorCode.unknownDiscountKind,
        'A discount is a percentage or an amount',
        place,
      );
  }
}
