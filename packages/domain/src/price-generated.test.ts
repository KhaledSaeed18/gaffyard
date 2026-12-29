import type { Money } from '@gaffyard/contracts/money';
import { describe, expect, it } from 'vitest';
import { dayRule, type FactorTable } from './billing-factor.ts';
import {
  type Discount,
  type DiscountableLine,
  type DiscountableOrder,
  type DiscountedOrder,
  discountKind,
  discountOrder,
  isAboveCeiling,
} from './discount.ts';
import {
  gearKind,
  lineKind,
  plainPrice,
  type RentalRules,
  type RentedGear,
  rentalPrice,
} from './line-price.ts';

/*
 * The slow calculation adds up fractions, unit by unit and day by day, and rounds only where doc 02 says
 * so. It uses none of the functions of the package.
 */

const dayLength = 86_400_000;
const usd = (amount: number): Money => ({ amount, currency: 'USD' });

/** The MINSTD generator: whole numbers below `limit` that are the same on every run. */
function generator(seed: number): (limit: number) => number {
  let state = seed;
  return (limit) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
}

type Next = ReturnType<typeof generator>;

/** An exact number: `top` over `bottom`, which is above zero. */
interface Fraction {
  readonly top: bigint;
  readonly bottom: bigint;
}

const whole = (value: number): Fraction => ({ top: BigInt(value), bottom: 1n });
const hundredths = (value: number): Fraction => ({ top: BigInt(value), bottom: 100n });
const times = (a: Fraction, b: Fraction): Fraction => ({
  top: a.top * b.top,
  bottom: a.bottom * b.bottom,
});

function plus(a: Fraction, b: Fraction): Fraction {
  return a.bottom === b.bottom
    ? { top: a.top + b.top, bottom: a.bottom }
    : { top: a.top * b.bottom + b.top * a.bottom, bottom: a.bottom * b.bottom };
}

const minus = (a: Fraction, b: Fraction) => plus(a, times(whole(-1), b));
const isLess = (a: Fraction, b: Fraction) => a.top * b.bottom < b.top * a.bottom;
const sum = (parts: readonly Fraction[]) => parts.reduce(plus, whole(0));

/** The largest whole number that is not above a fraction from zero on. */
const floor = ({ top, bottom }: Fraction) => Number(top / bottom);

/** The nearest whole number, and of two the even one. */
function nearest(value: Fraction): number {
  const below = floor(value);
  const [toBelow, toAbove] = [minus(value, whole(below)), minus(whole(below + 1), value)];
  if (isLess(toBelow, toAbove)) {
    return below;
  }
  return isLess(toAbove, toBelow) || below % 2 === 1 ? below + 1 : below;
}

const standard: FactorTable = [100, 175, 250, 300, 325, 350, 350];
const house: RentalRules = {
  dayRules: { dayRule: dayRule.periodsOf24Hours },
  standardFactors: standard,
  timeZone: 'Asia/Dubai',
};

function someFactors(next: Next): FactorTable {
  const one = 50 + next(100);
  const two = one + next(100);
  const three = two + next(100);
  const four = three + next(100);
  const five = four + next(100);
  const six = five + next(100);
  // Now and then less than the days before it.
  return [one, two, three, four, five, six, Math.max(1, six + next(200) - 100)];
}

/** What one day costs more than the days of its week before it, in hundredths of a day rate. */
function costOfDay(day: number, factors: FactorTable): number {
  const upTo = (count: number) => (count === 0 ? 0 : Math.min(...factors.slice(count - 1)));
  return upTo((day % 7) + 1) - upTo(day % 7);
}

function slowRental(rate: number, factors: FactorTable, units: number, days: number): number {
  const costs: Fraction[] = [];
  for (let unit = 0; unit < units; unit += 1) {
    for (let day = 0; day < days; day += 1) {
      costs.push(times(whole(rate), hundredths(costOfDay(day, factors))));
    }
  }
  return nearest(sum(costs));
}

/** Rates of a few cents show the rounding, and others are like real ones. */
const someRate = (next: Next) => next(next(2) === 0 ? 40 : 80_000);

interface RentalCase {
  readonly gear: RentedGear;
  readonly units: number;
  readonly days: number;
  readonly expected: number;
}

function someRental(next: Next): RentalCase {
  const units = 1 + next(6);
  const days = 1 + next(24);
  const kind = next(3);
  if (kind === 0) {
    const [rate, factors] = [someRate(next), next(2) === 0 ? null : someFactors(next)];
    const gear: RentedGear = { kind: gearKind.model, dayRate: usd(rate), factors };
    return { gear, units, days, expected: slowRental(rate, factors ?? standard, units, days) };
  }
  if (kind === 1) {
    const rate = someRate(next);
    const gear: RentedGear = { kind: gearKind.kitWithRate, dayRate: usd(rate) };
    return { gear, units, days, expected: slowRental(rate, standard, units, days) };
  }
  const components = Array.from({ length: 1 + next(4) }, () => ({
    dayRate: usd(someRate(next)),
    factors: next(2) === 0 ? null : someFactors(next),
    quantity: 1 + next(3),
  }));
  const prices = components.map(({ dayRate, factors, quantity }) =>
    slowRental(dayRate.amount, factors ?? standard, units * quantity, days),
  );
  const gear: RentedGear = { kind: gearKind.kitOfComponents, components };
  return { gear, units, days, expected: floor(sum(prices.map(whole))) };
}

function priceOf(gear: RentedGear, units: number, days: number) {
  const start = Date.parse('2027-01-12T06:00Z');
  return rentalPrice(gear, units, { start, end: start + days * dayLength }, house);
}

const percentages = [0, 1, 250, 500, 750, 1_000, 1_250, 2_000, 3_333, 5_000, 9_999, 10_000];

const somePercentage = (next: Next): Discount => ({
  kind: discountKind.percentage,
  percentage: percentages[next(percentages.length)] ?? 0,
});

const someAmount = (next: Next, limit: number): Discount => ({
  kind: discountKind.amount,
  amount: usd(next(limit + 1)),
});

/** None, a percentage, or an amount that is not above the limit. */
function someDiscount(next: Next, limit: number): Discount | null {
  const kind = next(3);
  if (kind === 0) {
    return null;
  }
  return kind === 1 ? somePercentage(next) : someAmount(next, limit);
}

/** Before it is rounded. */
function slowDiscount(price: Fraction, discount: Discount | null): Fraction {
  if (discount === null) {
    return whole(0);
  }
  return discount.kind === discountKind.amount
    ? whole(discount.amount.amount)
    : times(price, { top: BigInt(discount.percentage), bottom: 10_000n });
}

const kinds = Object.values(lineKind);
const isRented = ({ kind }: DiscountableLine) => kind === 'rental' || kind === 'sub_rental';

function slowLeft({ price, discount }: DiscountableLine): number {
  return price.amount - nearest(slowDiscount(whole(price.amount), discount));
}

const slowBase = (lines: readonly DiscountableLine[]) =>
  floor(sum(lines.filter(isRented).map((line) => whole(slowLeft(line)))));

/** Prices are often the same few cents, so that lines are equal and units are left over. */
function someOrder(next: Next): DiscountableOrder {
  const lines = Array.from({ length: next(7) }, (): DiscountableLine => {
    const price = next(next(2) === 0 ? 12 : 200_000);
    const kind = next(3) === 0 ? (kinds[next(kinds.length)] ?? 'rental') : 'rental';
    return { kind, price: usd(price), discount: someDiscount(next, price) };
  });
  return { currency: 'USD', lines, discount: someDiscount(next, slowBase(lines)) };
}

function orders(count: number, seed: number): DiscountableOrder[] {
  const next = generator(seed);
  return Array.from({ length: count }, () => someOrder(next));
}

/** One unit after the other goes to the line whose share is the furthest below its exact one. */
function slowShares(discount: number, bases: readonly number[]) {
  const base = floor(sum(bases.map(whole)));
  const exact = bases.map((each) =>
    base === 0 ? whole(0) : { top: BigInt(discount) * BigInt(each), bottom: BigInt(base) },
  );
  const shares = exact.map(floor);
  const leftOver = discount - floor(sum(shares.map(whole)));
  while (floor(sum(shares.map(whole))) < discount) {
    const missing = exact.map((each, index) => minus(each, whole(shares[index] ?? 0)));
    const most = missing.reduce((a, b) => (isLess(a, b) ? b : a));
    const first = missing.indexOf(most);
    shares[first] = (shares[first] ?? 0) + 1;
  }
  return { shares, leftOver };
}

const label = (value: unknown) => JSON.stringify(value);
const seeds = [20_261_229, 20_261_230, 20_261_231, 20_261_232];

describe('the price of generated rentals', () => {
  it.each(seeds)(
    'is that of a slow sum, for 250 rentals from %i, the same on every run',
    (seed) => {
      const next = generator(seed);
      for (let index = 0; index < 250; index += 1) {
        const rental = someRental(next);
        const { price, parts } = priceOf(rental.gear, rental.units, rental.days);
        expect(price, label(rental)).toEqual(usd(rental.expected));
        const ofParts = floor(sum(parts.map((part) => whole(part.price.amount))));
        expect(ofParts, label(rental)).toBe(price.amount);
      }
    },
  );

  it('is never lower for more units, at the same rate', () => {
    const next = generator(41);
    for (let index = 0; index < 400; index += 1) {
      const { gear, units, days } = someRental(next);
      const discount = somePercentage(next);
      const totalOf = (quantity: number) => {
        const { price } = priceOf(gear, quantity, days);
        const line = { kind: lineKind.rental, price, discount };
        const { total } = discountOrder({ currency: 'USD', lines: [line], discount: null });
        return [price.amount, total.amount] as const;
      };
      const [price, total] = totalOf(units);
      const [priceOfMore, totalOfMore] = totalOf(units + 1);
      expect(priceOfMore, label(gear)).toBeGreaterThanOrEqual(price);
      expect(totalOfMore, label({ gear, discount })).toBeGreaterThanOrEqual(total);
    }
  });

  /*
   * Units of one model on two lines in place of one. Rounding moves an amount by half a unit at most.
   *
   * - The price of one line is rounded once, and those of two lines twice: together 3 halves at most, and a
   *   whole number of units, so 1.
   * - With a percentage p off each line, what is left of a price P is P × (1 − p), again rounded once or
   *   twice: 1 × (1 − p) + 3 halves at most, which is 2 in whole units.
   * - An order discount as a percentage q leaves D × (1 − q) of that difference D, and both totals are
   *   rounded once: 2 halves more. For q above zero that is less than D + 1, so it adds nothing to D.
   */
  it.each([
    ['1 without a line discount', 43, false, 1],
    ['1 without a line discount', 73, false, 1],
    ['1 without a line discount', 79, false, 1],
    ['2 with a percentage off each line', 43, true, 2],
    ['2 with a percentage off each line', 73, true, 2],
    ['2 with a percentage off each line', 79, true, 2],
  ])(
    'changes by no more when units are put on two lines than %s, for 500 from %i',
    (_name, seed, hasDiscount, limit) => {
      const next = generator(seed);
      let most = 0;
      for (let index = 0; index < 500; index += 1) {
        const factors = someFactors(next);
        const gear: RentedGear = { kind: gearKind.model, dayRate: usd(someRate(next)), factors };
        const [a, b, days] = [1 + next(5), 1 + next(5), 1 + next(6)];
        const discount = hasDiscount ? somePercentage(next) : null;
        const ofOrder = next(2) === 0 ? null : somePercentage(next);
        const totalOf = (quantities: number[]) => {
          const lines = quantities.map((units) => {
            return { kind: lineKind.rental, price: priceOf(gear, units, days).price, discount };
          });
          return discountOrder({ currency: 'USD', lines, discount: ofOrder }).total.amount;
        };
        most = Math.max(most, Math.abs(totalOf([a + b]) - totalOf([a, b])));
      }
      // Not only below the limit: it is reached.
      expect(most).toBe(limit);
    },
  );
});

describe('the discounts of generated orders', () => {
  it.each(seeds)('are those of a slow calculation, for 500 orders from %i', (seed) => {
    let withLeftOver = 0;
    for (const order of orders(500, seed)) {
      const result = discountOrder(order);
      const lefts = order.lines.map(slowLeft);
      const bases = order.lines.map((line, index) => (isRented(line) ? (lefts[index] ?? 0) : 0));
      const discount = nearest(slowDiscount(whole(slowBase(order.lines)), order.discount));
      const { shares, leftOver } = slowShares(discount, bases);
      const expected = order.lines.map(({ price }, index) => {
        const [left = 0, share = 0] = [lefts[index], shares[index]];
        return {
          price,
          lineDiscount: usd(price.amount - left),
          orderDiscount: usd(share),
          remaining: usd(left - share),
        };
      });
      expect(result, label(order)).toEqual({
        lines: expected,
        orderDiscount: usd(discount),
        total: usd(floor(sum(expected.map(({ remaining }) => whole(remaining.amount))))),
      });
      withLeftOver += leftOver > 0 ? 1 : 0;
    }
    // Otherwise the cases would say little about the shares.
    expect(withLeftOver).toBeGreaterThan(100);
  });

  it.each(seeds)('are above a ceiling when their exact sum is, for 500 orders from %i', (seed) => {
    const next = generator(seed + 100);
    const count = { above: 0, at: 0, below: 0 };
    for (const order of orders(500, seed)) {
      const rentals = order.lines.filter(isRented);
      const price = sum(rentals.map((line) => whole(line.price.amount)));
      const ofLines = sum(
        rentals.map((line) => slowDiscount(whole(line.price.amount), line.discount)),
      );
      const all = plus(ofLines, slowDiscount(minus(price, ofLines), order.discount));
      const ceiling = percentages[next(percentages.length)] ?? 0;
      const limit = times(price, { top: BigInt(ceiling), bottom: 10_000n });
      expect(isAboveCeiling(order, ceiling), label({ order, ceiling })).toBe(isLess(limit, all));
      const isAt = !(isLess(limit, all) || isLess(all, limit));
      count[isAt ? 'at' : isLess(limit, all) ? 'above' : 'below'] += 1;
    }
    for (const cases of Object.values(count)) {
      expect(cases).toBeGreaterThan(20);
    }
  });

  it('add up to the minor unit, and no line goes below zero', () => {
    for (const order of orders(1_000, 47)) {
      const { lines, orderDiscount, total } = discountOrder(order);
      const add = (amounts: Money[]) => amounts.reduce((all, { amount }) => all + amount, 0);
      const sums = {
        prices: add(lines.map(({ price }) => price)),
        lineDiscounts: add(lines.map(({ lineDiscount }) => lineDiscount)),
        shares: add(lines.map((line) => line.orderDiscount)),
      };
      expect(sums.shares, label(order)).toBe(orderDiscount.amount);
      expect(total.amount, label(order)).toBe(sums.prices - sums.lineDiscounts - sums.shares);
      for (const { lineDiscount, orderDiscount: share, remaining } of lines) {
        const least = Math.min(lineDiscount.amount, share.amount, remaining.amount);
        expect(least, label(order)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('never raise a total when they are higher', () => {
    const next = generator(53);
    const more = (discount: Discount | null): Discount | null =>
      discount?.kind === discountKind.percentage
        ? { ...discount, percentage: Math.min(10_000, discount.percentage + 1 + next(400)) }
        : { kind: discountKind.percentage, percentage: 1 + next(400) };
    for (const order of orders(1_000, 59)) {
      const without = discountOrder({ ...order, discount: null }).total.amount;
      expect(discountOrder(order).total.amount, label(order)).toBeLessThanOrEqual(without);
      // An amount could be more than what a higher line discount leaves.
      const isAmount = order.discount?.kind === discountKind.amount;
      const before = { ...order, discount: isAmount ? null : order.discount };
      const { total } = discountOrder(before);
      const changed = next(6);
      const lines = before.lines.map((line, index) =>
        index === changed && line.discount?.kind !== discountKind.amount
          ? { ...line, discount: more(line.discount) }
          : line,
      );
      for (const after of [
        { ...before, lines },
        { ...before, discount: more(before.discount) },
      ]) {
        expect(discountOrder(after).total.amount, label({ before, after })).toBeLessThanOrEqual(
          total.amount,
        );
      }
    }
  });

  it('of zero are the same as none', () => {
    const zeros: Discount[] = [
      { kind: discountKind.percentage, percentage: 0 },
      { kind: discountKind.amount, amount: usd(0) },
    ];
    for (const order of orders(400, 61)) {
      const lines = order.lines.map((line) => ({ ...line, discount: null }));
      const none = discountOrder({ ...order, lines, discount: null });
      expect(none.lines.map(({ remaining }) => remaining)).toEqual(lines.map(({ price }) => price));
      for (const discount of zeros) {
        const zero = lines.map((line) => ({ ...line, discount }));
        expect(discountOrder({ ...order, lines: zero, discount }), label(order)).toEqual(none);
      }
    }
  });

  it('give the same total in another order of the lines, and move single units between ties', () => {
    let moved = 0;
    for (const order of orders(1_000, 67)) {
      const before = discountOrder(order);
      const after = discountOrder({ ...order, lines: order.lines.toReversed() });
      expect([after.total, after.orderDiscount]).toEqual([before.total, before.orderDiscount]);
      const bases = order.lines.map((line) => (isRented(line) ? slowLeft(line) : 0));
      const base = BigInt(slowBase(order.lines));
      // What rounding down takes from the share of a line. A unit moves only where another line loses the same.
      const lost = bases.map((each) =>
        base === 0n ? 0n : (BigInt(before.orderDiscount.amount) * BigInt(each)) % base,
      );
      const shareOf = ({ lines }: DiscountedOrder, index: number) =>
        lines[index]?.orderDiscount.amount ?? Number.NaN;
      for (const [index, line] of before.lines.entries()) {
        const other = after.lines.at(-1 - index);
        expect([other?.price, other?.lineDiscount]).toEqual([line.price, line.lineDiscount]);
        const change = Math.abs(shareOf(before, index) - (other?.orderDiscount.amount ?? 0));
        const isTie = lost.filter((each) => each === lost[index]).length > 1;
        expect(change, label(order)).toBeLessThanOrEqual(isTie ? 1 : 0);
        moved += change;
      }
    }
    // It does happen, which is why the lines are taken as they stand on the document.
    expect(moved).toBeGreaterThan(10);
  });

  it('of an order never fall for more units of the last line', () => {
    for (const order of orders(400, 71)) {
      const { discount } = order;
      const last = order.lines.at(-1);
      if (last && last.discount?.kind !== 'amount' && discount?.kind !== 'amount') {
        const totals = [1, 2, 3].map((units) => {
          const lines = [
            ...order.lines.slice(0, -1),
            { ...last, price: plainPrice(last.price, units) },
          ];
          return discountOrder({ ...order, lines }).total.amount;
        });
        expect(totals, label(order)).toEqual(totals.toSorted((a, b) => a - b));
      }
    }
  });
});
