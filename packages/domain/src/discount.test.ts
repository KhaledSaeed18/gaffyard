import type { Money } from '@gaffyard/contracts/money';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { dayRule, type FactorTable } from './billing-factor.ts';
import {
  type Discount,
  type DiscountableLine,
  type DiscountableOrder,
  discountKind,
  discountOrder,
  isAboveCeiling,
} from './discount.ts';
import {
  gearKind,
  type LineKind,
  lineKind,
  plainPrice,
  type RentalRules,
  rentalPrice,
} from './line-price.ts';
import { MoneyError, moneyErrorCode } from './money.ts';
import { fullPercentage, type Percentage } from './percentage.ts';
import { PriceError, type PricePlace, priceErrorCode } from './price-error.ts';

const usd = (amount: number): Money => ({ amount, currency: 'USD' });
const aed = (amount: number): Money => ({ amount, currency: 'AED' });

const share = (hundredthsOfPercent: number): Percentage => ({ hundredthsOfPercent });
/** In hundredths of a percent. */
const percent = (hundredths: number): Discount => ({
  kind: discountKind.percentage,
  percentage: share(hundredths),
});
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

const ceiling = share(2_000);

const threeDayWeek: FactorTable = [100, 200, 300, 300, 300, 300, 300];
const fourDayWeek: FactorTable = [100, 200, 300, 400, 400, 400, 400];
const northlight: RentalRules = {
  dayRules: { dayRule: dayRule.calendarDays, cutOffMinute: 10 * 60, weekend: null },
  standardFactors: threeDayWeek,
  timeZone: 'America/Los_Angeles',
};
const sahra: RentalRules = {
  dayRules: { dayRule: dayRule.periodsOf24Hours },
  standardFactors: fourDayWeek,
  timeZone: 'Asia/Dubai',
};

/** Units of a model for some days from Monday 25 January 2027, 09:00 in Los Angeles. */
function rented(
  dayRate: Money,
  units: number,
  days: number,
  {
    house = northlight,
    factors = null,
  }: { house?: RentalRules; factors?: FactorTable | null } = {},
): Money {
  const start = Date.parse('2027-01-25T17:00Z');
  const gear = { kind: gearKind.model, dayRate, factors };
  return rentalPrice(gear, units, { start, end: start + days * 86_400_000 }, house).price;
}

const sharesOf = (each: DiscountableOrder) =>
  discountOrder(each).lines.map(({ orderDiscountShare }) => orderDiscountShare.amount);

describe('discounts (the worked examples of doc 02, section 5)', () => {
  it('Five light stands with a discount that ends in half a fils', () => {
    const price = rented(aed(4_500), 5, 3, { house: sahra });
    const { total, lines } = discountOrder({
      currency: 'AED',
      lines: [line(price, percent(750))],
      discount: null,
    });
    expect(total).toEqual(aed(62_438));
    expect(lines).toEqual([
      {
        kind: lineKind.rental,
        price: aed(67_500),
        lineDiscount: aed(5_062),
        orderDiscountShare: aed(0),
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
    const slider = line(rented(usd(50_000), 1, 2), percent(2_000));
    const panels = line(rented(usd(8_000), 5, 2));
    const reached = order([slider, panels], percent(1_000));
    expect(discountOrder(reached)).toEqual({
      lines: [
        {
          kind: lineKind.rental,
          price: usd(100_000),
          lineDiscount: usd(20_000),
          orderDiscountShare: usd(8_000),
          remaining: usd(72_000),
        },
        {
          kind: lineKind.rental,
          price: usd(80_000),
          lineDiscount: usd(0),
          orderDiscountShare: usd(8_000),
          remaining: usd(72_000),
        },
      ],
      orderDiscount: usd(16_000),
      rentalTotal: usd(144_000),
      total: usd(144_000),
    });
    expect(isAboveCeiling(reached, ceiling)).toBe(false);
    // One cent more, on the order or on a line.
    expect(isAboveCeiling({ ...reached, discount: off(usd(16_000)) }, ceiling)).toBe(false);
    expect(isAboveCeiling({ ...reached, discount: off(usd(16_001)) }, ceiling)).toBe(true);
    const more = [{ ...slider, discount: off(usd(20_001)) }, panels];
    expect(isAboveCeiling({ ...reached, lines: more }, ceiling)).toBe(true);
  });

  it('An order discount as an amount', () => {
    const { lines, orderDiscount, total } = discountOrder(
      order([line(usd(60_000)), line(usd(40_000))], off(usd(5_000))),
    );
    expect(lines.map((each) => each.orderDiscountShare)).toEqual([usd(3_000), usd(2_000)]);
    expect(lines.map(({ remaining }) => remaining)).toEqual([usd(57_000), usd(38_000)]);
    expect([orderDiscount, total]).toEqual([usd(5_000), usd(95_000)]);
  });

  it('An amount off a line of five units', () => {
    const panels = line(rented(usd(8_000), 5, 1), off(usd(1_000)));
    const { lines, total } = discountOrder(order([panels]));
    expect(lines.map(({ price, lineDiscount }) => [price, lineDiscount])).toEqual([
      [usd(40_000), usd(1_000)],
    ]);
    expect(total).toEqual(usd(39_000));
  });

  it('Shares with a cent left over', () => {
    const three = [1, 2, 3].map(() => line(rented(usd(3_335), 1, 1)));
    const each = order(three, percent(1_000));
    expect(discountOrder(each).orderDiscount).toEqual(usd(1_000));
    expect(sharesOf(each)).toEqual([334, 333, 333]);
  });

  it('A cent left over between lines of different amounts', () => {
    const [stand, light] = [line(rented(usd(500), 1, 1)), line(rented(usd(1_500), 1, 1))];
    expect(sharesOf(order([stand, light], percent(1_250)))).toEqual([62, 188]);
    expect(sharesOf(order([light, stand], percent(1_250)))).toEqual([188, 62]);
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

  it('An amount that makes the discounts exactly 20 % on the document', () => {
    // 3.325 is 3.32 on the document, and 3.33 more make 6.65. Before rounding they are 6.655.
    const both = order([line(usd(3_325), percent(1_000))], off(usd(333)));
    const { lines, orderDiscount } = discountOrder(both);
    expect([...lines.map(({ lineDiscount }) => lineDiscount), orderDiscount]).toEqual([
      usd(332),
      usd(333),
    ]);
    expect(isAboveCeiling(both, ceiling)).toBe(false);
    expect(isAboveCeiling({ ...both, discount: off(usd(334)) }, ceiling)).toBe(true);
  });

  it('A ceiling of 100 % and all of the price given away', () => {
    // 3.333 is 3.33 on the document, and 30.00 are left. Before rounding, 33.333 are given away.
    const all = order([line(usd(3_333), percent(1_000))], off(usd(3_000)));
    expect(discountOrder(all).total).toEqual(usd(0));
    expect(isAboveCeiling(all, fullPercentage)).toBe(false);
  });

  it('An order whose lines have different factor tables', () => {
    const camera = rented(usd(60_000), 1, 7);
    const crane = rented(usd(40_000), 1, 7, { factors: fourDayWeek });
    expect([camera, crane]).toEqual([usd(180_000), usd(160_000)]);
    const { lines, orderDiscount, total } = discountOrder(
      order([line(camera), line(crane, null, lineKind.subRental)], percent(1_000)),
    );
    expect(lines.map((each) => each.orderDiscountShare)).toEqual([usd(18_000), usd(16_000)]);
    expect([orderDiscount, total]).toEqual([usd(34_000), usd(306_000)]);
  });

  it('A mixed order with a waiver', () => {
    const { lines, orderDiscount, rentalTotal, total } = discountOrder(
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
    expect(lines.map((each) => each.orderDiscountShare)).toEqual(
      [12_000, 8_000, 0, 0, 0].map((amount) => usd(amount)),
    );
    expect(orderDiscount).toEqual(usd(20_000));
    // What the waiver is taken from.
    expect(rentalTotal).toEqual(usd(180_000));
    // The total of the document, without the waiver of $270.00.
    expect(total).toEqual(usd(276_600 - 27_000));
  });
});

describe('discountOrder', () => {
  it('takes the order discount from what the line discounts leave', () => {
    const { lines } = discountOrder(
      order([line(usd(10_000), percent(5_000)), line(usd(5_000))], percent(1_000)),
    );
    expect(lines.map((each) => each.orderDiscountShare)).toEqual([usd(500), usd(500)]);
  });

  it('gives an odd cent to the first of two equal lines, wherever each one stands', () => {
    const [a, b] = [line(usd(101)), line(usd(101), null, lineKind.subRental)];
    for (const lines of [
      [a, b],
      [b, a],
    ]) {
      const result = discountOrder(order(lines, off(usd(1))));
      expect(result.lines.map((each) => each.orderDiscountShare)).toEqual([usd(1), usd(0)]);
      expect(result.total).toEqual(usd(201));
    }
  });

  it('can take all of the price, but not more', () => {
    const free = {
      lines: [
        {
          kind: lineKind.rental,
          price: usd(500),
          lineDiscount: usd(500),
          orderDiscountShare: usd(0),
          remaining: usd(0),
        },
      ],
      orderDiscount: usd(0),
      rentalTotal: usd(0),
      total: usd(0),
    };
    for (const discount of [percent(10_000), off(usd(500))]) {
      expect(discountOrder(order([line(usd(500), discount)], percent(1_000)))).toEqual(free);
      expect(discountOrder(order([line(usd(500))], discount)).total).toEqual(usd(0));
    }
  });

  it('has an answer without lines, and without rental lines', () => {
    const sale = line(usd(500), null, lineKind.sale);
    expect(discountOrder(order([], percent(1_000)))).toEqual({
      lines: [],
      orderDiscount: usd(0),
      rentalTotal: usd(0),
      total: usd(0),
    });
    expect(discountOrder(order([sale], percent(1_000))).total).toEqual(usd(500));
    expect(discountOrder(order([sale], off(usd(0)))).total).toEqual(usd(500));
  });
});

describe('discounts near the largest amount that can be stored', () => {
  // Floating point gives one minor unit more for each of the first two, and one less for the third.
  it.each([
    [9_007_199_254_740_988, 3_333, 3_002_099_511_605_171],
    [9_007_199_254_740_926, 750, 675_539_944_105_569],
    [9_007_199_254_740_987, 7_777, 7_004_898_860_412_066],
  ])('are exact: %d less %d hundredths of a percent', (price, hundredths, expected) => {
    const { lines } = discountOrder(order([line(usd(price), percent(hundredths))]));
    expect(lines.map(({ lineDiscount }) => lineDiscount)).toEqual([usd(expected)]);
  });

  it('are above a ceiling by a part of a minor unit', () => {
    const price = usd(9_007_199_254_740_990);
    const isAbove = (amount: number) =>
      isAboveCeiling(order([line(price, off(usd(amount)))]), share(3_333));
    // The ceiling is at 3,002,099,511,605,171.967, and floating point does not see the difference.
    expect([isAbove(3_002_099_511_605_171), isAbove(3_002_099_511_605_172)]).toEqual([false, true]);
  });
});

describe('isAboveCeiling', () => {
  it.each([
    // 10 % and then 10 % are 19 % together: 6.3365, for which the document shows 3.34 and 3.00.
    ['exactly at it', 1_900, false],
    ['a hundredth of a percent below', 1_899, true],
  ])('judges a line and an order discount together: a ceiling %s', (_name, limit, isAbove) => {
    const both = order([line(usd(3_335), percent(1_000))], percent(1_000));
    expect(isAboveCeiling(both, share(limit))).toBe(isAbove);
  });

  it('does not judge discounts on other lines', () => {
    for (const kind of [lineKind.sale, lineKind.service, lineKind.fee]) {
      const lines = [line(usd(1_000)), line(usd(1_000), percent(10_000), kind)];
      expect(isAboveCeiling(order(lines), share(0))).toBe(false);
    }
  });

  it('has no order above 100 %, whichever way all of the price is given away', () => {
    for (const each of [
      order([line(usd(999), percent(10_000))]),
      order([line(usd(999))], percent(10_000)),
      order([line(usd(1), percent(100))], off(usd(1))),
    ]) {
      expect(discountOrder(each).total).toEqual(usd(0));
      expect(isAboveCeiling(each, fullPercentage)).toBe(false);
    }
  });

  it('has nothing above it without a discount, or when the document shows none', () => {
    expect(isAboveCeiling(order([line(usd(999))]), share(0))).toBe(false);
    expect(isAboveCeiling(order([]), share(0))).toBe(false);
    // 21 % of a cent is nothing on the document, and 21 % of a dollar is too much.
    expect(isAboveCeiling(order([line(usd(1), percent(2_100))]), ceiling)).toBe(false);
    expect(isAboveCeiling(order([line(usd(100), percent(2_100))]), ceiling)).toBe(true);
    expect(isAboveCeiling(order([line(usd(100), percent(100))]), share(0))).toBe(true);
  });

  it('takes no bare number, which could be meant in percent, and no billing factor', () => {
    expectTypeOf<number>().not.toExtend<Percentage>();
    expectTypeOf<FactorTable[number]>().not.toExtend<Percentage>();
    const twenty: Percentage = JSON.parse('20');
    expect(() => isAboveCeiling(order([]), twenty)).toThrow('A percentage is');
  });
});

describe('discounts that are refused', () => {
  const code = priceErrorCode;

  function errorOf(operation: () => unknown): PriceError | MoneyError | undefined {
    try {
      operation();
    } catch (error) {
      if (error instanceof PriceError || error instanceof MoneyError) {
        return error;
      }
      throw error;
    }
    return undefined;
  }

  function codesOf(each: DiscountableOrder): string[] {
    return [() => discountOrder(each), () => isAboveCeiling(each, ceiling)].map(
      (operation) => errorOf(operation)?.code ?? 'did not throw',
    );
  }

  /** The code, and what the error is about. */
  function faultOf(each: DiscountableOrder): [string, PricePlace | null] | undefined {
    const error = errorOf(() => discountOrder(each));
    return error instanceof PriceError ? [error.code, error.place] : undefined;
  }

  const onOrder: PricePlace = { on: 'order' };
  const third: PricePlace = { on: 'line', index: 2 };

  it.each<[string, Discount, string]>([
    ['a percentage below zero', percent(-1), code.invalidPercentage],
    ['more than 100 %', percent(10_001), code.invalidPercentage],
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

  it('a line below zero, also when it is no rental, so that no credit is a line', () => {
    for (const kind of Object.values(lineKind)) {
      const refused = [code.negativePrice, code.negativePrice];
      expect(codesOf(order([line(usd(-1), null, kind)]))).toEqual(refused);
    }
  });

  it.each<[string, Discount, string]>([
    ['a percentage that is none', percent(10_001), code.invalidPercentage],
    ['an amount below zero', off(usd(-1)), code.negativeDiscount],
    ['more than the price', off(usd(1_001)), code.discountAbovePrice],
    ['a kind that there is not', JSON.parse('{"kind":"percent"}'), code.unknownDiscountKind],
    ['no kind', JSON.parse('{"percentage":{"hundredthsOfPercent":1}}'), code.unknownDiscountKind],
    ['no percentage', JSON.parse('{"kind":"percentage"}'), code.invalidPercentage],
    ['no amount', JSON.parse('{"kind":"amount"}'), code.missingAmount],
  ])('with the line at fault, or the order: %s', (_name, discount, expected) => {
    const good = line(usd(500), percent(1_000));
    expect(faultOf(order([good, good, line(usd(1_000), discount)]))).toEqual([expected, third]);
    expect(faultOf(order([line(usd(1_000))], discount))).toEqual([expected, onOrder]);
  });

  it('with the line at fault: a price below zero, no price, and a kind that there is not', () => {
    const good = line(usd(500));
    const noPrice: DiscountableLine = JSON.parse('{"kind":"rental","discount":null}');
    const kind: LineKind = JSON.parse('"subrental"');
    for (const [bad, expected] of [
      [line(usd(-1)), code.negativePrice],
      [noPrice, code.missingAmount],
      [line(usd(500), null, kind), code.unknownLineKind],
    ] as const) {
      expect(faultOf(order([good, good, bad]))).toEqual([expected, third]);
    }
  });

  it('a line in another currency', () => {
    const mixed = [line(usd(1)), line(aed(1), null, lineKind.sale)];
    const mismatch = moneyErrorCode.currencyMismatch;
    expect(codesOf(order(mixed))).toEqual([mismatch, mismatch]);
  });

  it.each([-1, 0.5, 10_001])('a ceiling of %d hundredths of a percent', (limit) => {
    expect(() => isAboveCeiling(order([]), share(limit))).toThrow('A percentage is');
  });
});
