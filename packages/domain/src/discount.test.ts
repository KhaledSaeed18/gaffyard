import type { Money } from '@gaffyard/contracts/money';
import { describe, expect, it } from 'vitest';
import { dayRule } from './billing-factor.ts';
import {
  type Discount,
  type DiscountableLine,
  type DiscountableOrder,
  discountKind,
  discountOrder,
  fullPercentage,
  isAboveCeiling,
} from './discount.ts';
import {
  gearKind,
  type LineKind,
  lineKind,
  PriceError,
  plainPrice,
  priceErrorCode,
  rentalPrice,
} from './line-price.ts';
import { MoneyError, moneyErrorCode } from './money.ts';

const usd = (amount: number): Money => ({ amount, currency: 'USD' });
const aed = (amount: number): Money => ({ amount, currency: 'AED' });

/** In hundredths of a percent. */
const percent = (percentage: number): Discount => ({ kind: discountKind.percentage, percentage });
const off = (amount: Money): Discount => ({ kind: discountKind.amount, amount });

function line(
  price: Money,
  discount: Discount | null = null,
  kind: LineKind = lineKind.rental,
): DiscountableLine {
  return { kind, price, discount };
}

function order(lines: DiscountableLine[], discount: Discount | null = null): DiscountableOrder {
  return { currency: 'USD', lines, discount };
}

const ceiling = 2_000;

describe('discounts (the worked examples of doc 02, section 5)', () => {
  it('Five light stands with a discount that ends in half a fils', () => {
    const start = Date.parse('2027-01-12T06:00Z');
    const { price } = rentalPrice(
      { kind: gearKind.model, dayRate: aed(4_500), factors: null },
      5,
      { start, end: start + 3 * 86_400_000 },
      {
        dayRules: { dayRule: dayRule.periodsOf24Hours },
        standardFactors: [100, 200, 300, 400, 400, 400, 400],
        timeZone: 'Asia/Dubai',
      },
    );
    const { total, lines } = discountOrder({
      currency: 'AED',
      lines: [line(price, percent(750))],
      discount: null,
    });
    expect(total).toEqual(aed(62_438));
    expect(lines).toEqual([
      {
        price: aed(67_500),
        lineDiscount: aed(5_062),
        orderDiscount: aed(0),
        remaining: aed(62_438),
      },
    ]);
  });

  it('A line discount that goes up to the even neighbour', () => {
    const { total, lines } = discountOrder(order([line(usd(3_335), percent(1_000))]));
    expect(lines.map(({ lineDiscount }) => lineDiscount)).toEqual([usd(334)]);
    expect(total).toEqual(usd(3_001));
  });

  it('A sale with a discount of its own', () => {
    const tape = line(plainPrice(usd(2_400), 4), percent(2_500), lineKind.sale);
    expect(discountOrder(order([tape])).total).toEqual(usd(7_200));
  });

  it('Discounts that reach the ceiling', () => {
    const slider = line(usd(100_000), percent(2_000));
    const panels = line(usd(80_000));
    const reached = order([slider, panels], percent(1_000));
    expect(discountOrder(reached)).toEqual({
      lines: [
        {
          price: usd(100_000),
          lineDiscount: usd(20_000),
          orderDiscount: usd(8_000),
          remaining: usd(72_000),
        },
        {
          price: usd(80_000),
          lineDiscount: usd(0),
          orderDiscount: usd(8_000),
          remaining: usd(72_000),
        },
      ],
      orderDiscount: usd(16_000),
      total: usd(144_000),
    });
    expect(isAboveCeiling(reached, ceiling)).toBe(false);
    // One cent more, on the order or on a line.
    expect(isAboveCeiling({ ...reached, discount: off(usd(16_000)) }, ceiling)).toBe(false);
    expect(isAboveCeiling({ ...reached, discount: off(usd(16_001)) }, ceiling)).toBe(true);
    const more = [line(usd(100_000), off(usd(20_001))), panels];
    expect(isAboveCeiling({ ...reached, lines: more }, ceiling)).toBe(true);
  });

  it('An order discount as an amount', () => {
    const { lines, orderDiscount, total } = discountOrder(
      order([line(usd(60_000)), line(usd(40_000))], off(usd(5_000))),
    );
    expect(lines.map((each) => each.orderDiscount)).toEqual([usd(3_000), usd(2_000)]);
    expect(lines.map(({ remaining }) => remaining)).toEqual([usd(57_000), usd(38_000)]);
    expect([orderDiscount, total]).toEqual([usd(5_000), usd(95_000)]);
  });

  it('Shares with a cent left over', () => {
    const { lines, orderDiscount } = discountOrder(
      order([line(usd(3_335)), line(usd(3_335)), line(usd(3_335))], percent(1_000)),
    );
    expect(orderDiscount).toEqual(usd(1_000));
    expect(lines.map((each) => each.orderDiscount)).toEqual([usd(334), usd(333), usd(333)]);
  });

  it('A ceiling that a delivery does not lift', () => {
    const rental = line(usd(100_000), percent(2_500));
    const delivery = line(usd(100_000), null, lineKind.service);
    expect(isAboveCeiling(order([rental, delivery]), ceiling)).toBe(true);
    expect(isAboveCeiling(order([rental, line(usd(100_000))]), ceiling)).toBe(false);
  });

  it('A ceiling and a discount that is rounded up', () => {
    const asPercentage = order([line(usd(3_333), percent(2_000))]);
    const asAmount = order([line(usd(3_333), off(usd(667)))]);
    for (const each of [asPercentage, asAmount]) {
      expect(discountOrder(each).lines.map(({ lineDiscount }) => lineDiscount)).toEqual([usd(667)]);
    }
    expect(isAboveCeiling(asPercentage, ceiling)).toBe(false);
    expect(isAboveCeiling(asAmount, ceiling)).toBe(true);
  });

  it('An order whose lines have different factor tables', () => {
    const { lines, orderDiscount, total } = discountOrder(
      order([line(usd(180_000)), line(usd(160_000), null, lineKind.subRental)], percent(1_000)),
    );
    expect(lines.map((each) => each.orderDiscount)).toEqual([usd(18_000), usd(16_000)]);
    expect([orderDiscount, total]).toEqual([usd(34_000), usd(306_000)]);
  });

  it('A mixed order with a waiver', () => {
    const { lines, orderDiscount, total } = discountOrder(
      order(
        [
          line(usd(120_000)),
          line(usd(80_000), null, lineKind.subRental),
          line(usd(9_600), null, lineKind.sale),
          line(usd(12_000), null, lineKind.service),
          line(usd(48_000), null, lineKind.service),
        ],
        percent(1_000),
      ),
    );
    expect(lines.map((each) => each.orderDiscount)).toEqual(
      [12_000, 8_000, 0, 0, 0].map((amount) => usd(amount)),
    );
    expect(orderDiscount).toEqual(usd(20_000));
    // The total of the document, without the waiver of $270.00.
    expect(total).toEqual(usd(276_600 - 27_000));
  });
});

describe('discountOrder', () => {
  it('takes the order discount from what the line discounts leave', () => {
    const { lines } = discountOrder(
      order([line(usd(10_000), percent(5_000)), line(usd(5_000))], percent(1_000)),
    );
    expect(lines.map((each) => each.orderDiscount)).toEqual([usd(500), usd(500)]);
  });

  it('gives an odd cent to the first of two equal lines, wherever each one stands', () => {
    const [a, b] = [line(usd(101)), line(usd(101), null, lineKind.subRental)];
    for (const lines of [
      [a, b],
      [b, a],
    ]) {
      const result = discountOrder(order(lines, off(usd(1))));
      expect(result.lines.map((each) => each.orderDiscount)).toEqual([usd(1), usd(0)]);
      expect(result.total).toEqual(usd(201));
    }
  });

  it('can take all of the price, but not more', () => {
    const free = {
      lines: [
        { price: usd(500), lineDiscount: usd(500), orderDiscount: usd(0), remaining: usd(0) },
      ],
      orderDiscount: usd(0),
      total: usd(0),
    };
    for (const discount of [percent(fullPercentage), off(usd(500))]) {
      expect(discountOrder(order([line(usd(500), discount)], percent(1_000)))).toEqual(free);
      expect(discountOrder(order([line(usd(500))], discount)).total).toEqual(usd(0));
    }
  });

  it('has an answer without lines, and without rental lines', () => {
    const sale = line(usd(500), null, lineKind.sale);
    expect(discountOrder(order([], percent(1_000)))).toEqual({
      lines: [],
      orderDiscount: usd(0),
      total: usd(0),
    });
    expect(discountOrder(order([sale], percent(1_000))).total).toEqual(usd(500));
    expect(discountOrder(order([sale], off(usd(0)))).total).toEqual(usd(500));
  });
});

describe('isAboveCeiling', () => {
  it.each([
    // 10 % and then 10 % are 19 % together.
    ['exactly at it', 1_900, false],
    ['a hundredth of a percent below', 1_899, true],
  ])('judges a line and an order discount together: a ceiling %s', (_name, limit, isAbove) => {
    const both = order([line(usd(3_333), percent(1_000))], percent(1_000));
    expect(isAboveCeiling(both, limit)).toBe(isAbove);
  });

  it('does not judge discounts on other lines', () => {
    for (const kind of [lineKind.sale, lineKind.service, lineKind.fee]) {
      const lines = [line(usd(1_000)), line(usd(1_000), percent(fullPercentage), kind)];
      expect(isAboveCeiling(order(lines), 0)).toBe(false);
    }
  });

  it('is never above 100 %, and nothing is above any ceiling without a discount', () => {
    const lines = [line(usd(999), percent(fullPercentage))];
    expect(isAboveCeiling(order(lines), fullPercentage)).toBe(false);
    expect(isAboveCeiling(order([line(usd(999))]), 0)).toBe(false);
    expect(isAboveCeiling(order([]), 0)).toBe(false);
    expect(isAboveCeiling(order([line(usd(999), percent(1))]), 0)).toBe(true);
  });
});

describe('discounts that are refused', () => {
  const code = priceErrorCode;

  function codesOf(each: DiscountableOrder): string[] {
    return [() => discountOrder(each), () => isAboveCeiling(each, ceiling)].map((operation) => {
      try {
        operation();
      } catch (error) {
        if (error instanceof PriceError || error instanceof MoneyError) {
          return error.code;
        }
        throw error;
      }
      return 'did not throw';
    });
  }

  it.each<[string, Discount, string]>([
    ['a percentage below zero', percent(-1), code.invalidPercentage],
    ['more than 100 %', percent(fullPercentage + 1), code.invalidPercentage],
    ['a part of a hundredth of a percent', percent(0.5), code.invalidPercentage],
    ['no number', percent(Number.NaN), code.invalidPercentage],
    ['an amount below zero', off(usd(-1)), code.negativeDiscount],
    ['more than the price', off(usd(1_001)), code.discountAbovePrice],
    ['another currency', off(aed(1)), moneyErrorCode.currencyMismatch],
    ['a part of a cent', off(usd(0.5)), moneyErrorCode.amountNotInteger],
  ])('%s, on a line and on an order', (_name, discount, expected) => {
    expect(codesOf(order([line(usd(1_000), discount)]))).toEqual([expected, expected]);
    expect(codesOf(order([line(usd(1_000))], discount))).toEqual([expected, expected]);
    const sale = line(usd(1_000), discount, lineKind.sale);
    expect(codesOf(order([sale]))).toEqual([expected, expected]);
  });

  it('an order discount above what the line discounts leave of the rental lines', () => {
    const lines = [line(usd(1_000), off(usd(400))), line(usd(1_000), null, lineKind.sale)];
    expect(codesOf(order(lines, off(usd(600))))).toEqual(['did not throw', 'did not throw']);
    const refused = [code.discountAbovePrice, code.discountAbovePrice];
    expect(codesOf(order(lines, off(usd(601))))).toEqual(refused);
    expect(() => discountOrder(order(lines, off(usd(601))))).toThrow('601 minor units is more');
  });

  it('a line below zero, and one in another currency', () => {
    expect(codesOf(order([line(usd(-1))]))).toEqual([code.negativePrice, code.negativePrice]);
    const mixed = [line(usd(1)), line(aed(1), null, lineKind.sale)];
    const mismatch = moneyErrorCode.currencyMismatch;
    expect(codesOf(order(mixed))).toEqual([mismatch, mismatch]);
  });

  it.each([-1, 0.5, fullPercentage + 1])('a ceiling of %d hundredths of a percent', (limit) => {
    expect(() => isAboveCeiling(order([]), limit)).toThrow('A percentage is');
  });
});
