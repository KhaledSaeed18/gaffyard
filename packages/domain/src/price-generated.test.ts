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
import { fullPercentage, type Percentage } from './percentage.ts';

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

/** The nearest whole number, and of two the even one, or for tax the higher one. */
function nearest(value: Fraction, ofTwo: 'even' | 'higher' = 'even'): number {
  const below = floor(value);
  const [toBelow, toAbove] = [minus(value, whole(below)), minus(whole(below + 1), value)];
  if (isLess(toBelow, toAbove)) {
    return below;
  }
  const isUp = isLess(toAbove, toBelow) || ofTwo === 'higher' || below % 2 === 1;
  return isUp ? below + 1 : below;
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

/** Rates of a few cents show the rounding, others are like real ones, and some are too large for floats. */
function someRate(next: Next): number {
  const size = next(5);
  return size === 0 ? 100_000_000_000 + next(2_000_000_000) * 450 : next(size < 3 ? 40 : 80_000);
}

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

const share = (hundredthsOfPercent: number): Percentage => ({ hundredthsOfPercent });
const percentages = [0, 1, 250, 500, 750, 1_000, 1_250, 2_000, 3_333, 5_000, 9_999, 10_000];

const somePercentage = (next: Next): Discount => ({
  kind: discountKind.percentage,
  percentage: share(percentages[next(percentages.length)] ?? 0),
});

const off = (amount: number): Discount => ({ kind: discountKind.amount, amount: usd(amount) });

/** Now and then all that there is. */
const someAmount = (next: Next, limit: number): Discount =>
  off(next(5) === 0 ? limit : Math.floor(limit / (1 + next(4))) - next(1 + Math.floor(limit / 5)));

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
    : times(price, { top: BigInt(discount.percentage.hundredthsOfPercent), bottom: 10_000n });
}

const kinds = Object.values(lineKind);
const isRented = ({ kind }: DiscountableLine) => kind === 'rental' || kind === 'sub_rental';

function slowLeft({ price, discount }: DiscountableLine): number {
  return price.amount - nearest(slowDiscount(whole(price.amount), discount));
}

const slowBase = (lines: readonly DiscountableLine[]) =>
  floor(sum(lines.filter(isRented).map((line) => whole(slowLeft(line)))));

/** Prices are often the same few cents, so that lines are equal and units are left over. Some are huge. */
function somePrice(next: Next): number {
  const size = next(9);
  return size === 0 ? 450_000_000_000_000 - next(2_000_000_000) : next(size < 5 ? 12 : 200_000);
}

function someOrder(next: Next): DiscountableOrder {
  // In a third of the orders, all prices are small multiples of one, so that lines lose the same part of a unit.
  const isEven = next(3) === 0;
  const lines = Array.from({ length: next(7) }, (): DiscountableLine => {
    const price = isEven ? 500 * (1 + next(4)) : somePrice(next);
    const kind = next(3) === 0 ? (kinds[next(kinds.length)] ?? 'rental') : 'rental';
    return { kind, price: usd(price), discount: isEven ? null : someDiscount(next, price) };
  });
  return { currency: 'USD', lines, discount: someDiscount(next, slowBase(lines)) };
}

function orders(count: number, seed: number): DiscountableOrder[] {
  const next = generator(seed);
  return Array.from({ length: count }, () => someOrder(next));
}

/**
 * One unit after the other goes to the line whose share is the furthest below its exact one, and of equal
 * ones to the line with the most left.
 */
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
    const largest = Math.max(...bases.filter((_, index) => !isLess(missing[index] ?? most, most)));
    const first = missing.findIndex(
      (each, index) => !isLess(each, most) && bases[index] === largest,
    );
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

  it.each([41, 107])('is never lower for more units, for 200 rentals from %i', (seed) => {
    const next = generator(seed);
    for (let index = 0; index < 200; index += 1) {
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
   * Units on two lines in place of one. Rounding moves an amount by half a unit at most. k is the number of
   * components that are priced by themselves: 1 for a model and for a kit with a rate of its own.
   *
   * - The price of a component is rounded once for one line, and twice for two lines: together 3 halves at
   *   most, and a whole number of units, so 1. For all components, that is k.
   * - With a percentage p off each line, what is left of a price P is P × (1 − p), again rounded once or
   *   twice: k × (1 − p) + 3 halves at most, which for p above zero is k + 1 in whole units.
   * - With an amount off the line that is divided over the two lines, the same is taken from both: k. If
   *   the two lines cost less than the one, they can refuse an amount that the one accepts, by k at most.
   * - An order discount as a percentage q leaves D × (1 − q) of that difference D, and both order discounts
   *   are rounded once: 2 halves more. For q above zero that is less than D + 1, so it adds nothing to D.
   */
  const splits = [1, 2, 3, 4].flatMap((parts) =>
    [43, 73, 79, 83, 89, 97, 101, 103].map((seed) => ({ parts, seed })),
  );
  it.each(splits)(
    'changes on two lines by 1 for each component at most, and by 1 more with a percentage off, for 100 kits of $parts from $seed',
    ({ parts, seed }) => {
      const next = generator(seed);
      const most = { nothing: 0, percentage: 0, amount: 0 };
      for (let index = 0; index < 100; index += 1) {
        // In half of the cases all components are the same, so that they are rounded in the same direction.
        const factors: FactorTable = [150, 250, 350, 450, 550, 650, 750];
        const same = { dayRate: usd(next(40)), factors, quantity: 1 };
        const isSame = next(2) === 0;
        const components = Array.from({ length: parts }, () =>
          isSame
            ? same
            : { dayRate: usd(someRate(next)), factors: someFactors(next), quantity: 1 + next(2) },
        );
        const gear: RentedGear = { kind: gearKind.kitOfComponents, components };
        const [a, b, days] = [1 + next(5), 1 + next(5), 1 + next(6)];
        const prices = [a, b, a + b].map((units) => priceOf(gear, units, days).price.amount);
        const [ofA = 0, ofB = 0, ofBoth = 0] = prices;
        const ofOrder = next(2) === 0 ? null : somePercentage(next);
        const totalOf = (split: [price: number, discount: Discount | null][]) => {
          const lines = split.map(([price, discount]) => {
            return { kind: lineKind.rental, price: usd(price), discount };
          });
          return discountOrder({ currency: 'USD', lines, discount: ofOrder }).total.amount;
        };
        const change = (one: Discount | null, onA: Discount | null, onB: Discount | null) => {
          const oneLine = totalOf([[ofBoth, one]]);
          const twoLines = totalOf([
            [ofA, onA],
            [ofB, onB],
          ]);
          return Math.abs(oneLine - twoLines);
        };
        const percentage = somePercentage(next);
        const amount = Math.max(0, ofBoth - next(1 + next(ofBoth + 1)));
        const onA = Math.min(amount, ofA);
        most.nothing = Math.max(most.nothing, change(null, null, null));
        most.percentage = Math.max(most.percentage, change(percentage, percentage, percentage));
        // When the two lines cost less than the amount, they refuse it, however it is divided.
        const excess = amount - ofA - ofB;
        const changed = excess > 0 ? excess : change(off(amount), off(onA), off(amount - onA));
        most.amount = Math.max(most.amount, changed);
      }
      expect(most.nothing).toBeLessThanOrEqual(parts);
      expect(most.percentage).toBeLessThanOrEqual(parts + 1);
      expect(most.amount).toBeLessThanOrEqual(parts);
      // The cases come near the limits, and the tests below reach them.
      expect(Math.min(...Object.values(most)), label(most)).toBeGreaterThanOrEqual(parts);
    },
  );
});

describe('units on two lines in place of one', () => {
  // The components of each kit are all the same, for one day at the factor 1.5.
  it.each([
    [1, 5, 500],
    [2, 1, 1_000],
    [3, 1, 750],
    [4, 1, 500],
  ])(
    'can change by all of that: %i components at %i, with %i hundredths of a percent off',
    (parts, rate, hundredths) => {
      const factors: FactorTable = [150, 150, 150, 150, 150, 150, 150];
      const components = Array.from({ length: parts }, () => ({
        dayRate: usd(rate),
        factors,
        quantity: 1,
      }));
      const gear: RentedGear = { kind: gearKind.kitOfComponents, components };
      const discount: Discount = {
        kind: discountKind.percentage,
        percentage: share(hundredths),
      };
      const [one, two] = [1, 2].map((units) => {
        const line = { kind: lineKind.rental, price: priceOf(gear, units, 1).price };
        const totalOf = (ofLine: Discount | null) => {
          const lines = Array.from({ length: 2 / units }, () => ({ ...line, discount: ofLine }));
          return discountOrder({ currency: 'USD', lines, discount: null }).total.amount;
        };
        return { full: totalOf(null), less: totalOf(discount) };
      });
      expect((one?.full ?? 0) - (two?.full ?? 0)).toBe(parts);
      expect((one?.less ?? 0) - (two?.less ?? 0)).toBe(parts + 1);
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
      const expected = order.lines.map(({ kind, price }, index) => {
        const [left = 0, part = 0] = [lefts[index], shares[index]];
        return {
          kind,
          price,
          lineDiscount: usd(price.amount - left),
          orderDiscountShare: usd(part),
          remaining: usd(left - part),
        };
      });
      expect(result, label(order)).toEqual({
        lines: expected,
        orderDiscount: usd(discount),
        rentalTotal: usd(slowBase(order.lines) - discount),
        total: usd(floor(sum(expected.map(({ remaining }) => whole(remaining.amount))))),
      });
      withLeftOver += leftOver > 0 ? 1 : 0;
    }
    // Otherwise the cases would say little about the shares.
    expect(withLeftOver).toBeGreaterThan(100);
  });

  it.each(seeds)('are above a ceiling as doc 02 says, for 500 orders from %i', (seed) => {
    const next = generator(seed + 100);
    const count = { above: 0, onlyShown: 0, onlyExact: 0, within: 0 };
    for (const some of orders(500, seed)) {
      const ceiling = percentages[next(percentages.length)] ?? 0;
      const steered = next(3);
      // In a third of the orders, each line has the percentage of the ceiling, and in another a part of it.
      const ofLine = share(steered === 0 ? ceiling : Math.floor(ceiling / 3));
      const same: Discount = { kind: discountKind.percentage, percentage: ofLine };
      const lines =
        steered < 2 ? some.lines.map((line) => ({ ...line, discount: same })) : some.lines;
      const rentals = lines.filter(isRented);
      const price = sum(rentals.map((line) => whole(line.price.amount)));
      const limit = times(price, { top: BigInt(ceiling), bottom: 10_000n });
      const base = slowBase(lines);
      const shownOfLines = floor(price) - base;
      // In the second third, the document shows as much as the ceiling allows, or a unit more.
      const most = floor(limit) - shownOfLines + next(2);
      const reaching = steered === 1 && most >= 0 && most <= base ? off(most) : null;
      const order = { ...some, lines, discount: steered < 2 ? reaching : some.discount };
      const shown = shownOfLines + nearest(slowDiscount(whole(base), order.discount));
      const ofLines = sum(
        rentals.map((line) => slowDiscount(whole(line.price.amount), line.discount)),
      );
      const exact = plus(ofLines, slowDiscount(minus(price, ofLines), order.discount));
      const [isShown, isExact] = [isLess(limit, whole(shown)), isLess(limit, exact)];
      expect(isAboveCeiling(order, share(ceiling)), label({ order, ceiling })).toBe(
        isShown && isExact,
      );
      if (isShown) {
        count[isExact ? 'above' : 'onlyShown'] += 1;
      } else {
        count[isExact ? 'onlyExact' : 'within'] += 1;
      }
    }
    for (const cases of Object.values(count)) {
      expect(cases, label(count)).toBeGreaterThan(10);
    }
  });

  it('are never above a ceiling of 100 %, whatever is accepted', () => {
    let free = 0;
    for (const order of orders(1_000, 83)) {
      expect(isAboveCeiling(order, fullPercentage), label(order)).toBe(false);
      const all = { ...order, discount: off(slowBase(order.lines)) };
      expect(isAboveCeiling(all, fullPercentage), label(all)).toBe(false);
      free += slowBase(order.lines) > 0 ? 1 : 0;
    }
    expect(free).toBeGreaterThan(500);
  });

  /*
   * p off a line and q off what is left are 1 − (1 − p) × (1 − q) = p + q − p × q before rounding, so no more
   * than p + q. Lines with less than p off make it less. What the document shows can be more.
   */
  it('are not above a ceiling when their percentages add up to it', () => {
    const next = generator(89);
    let shownAbove = 0;
    for (const { lines: some } of orders(1_000, 97)) {
      // Whole percents, so that p × q is a whole number of hundredths of a percent.
      const [ofLines, ofOrder] = [100 * next(51), next(2) === 0 ? 0 : 100 * next(51)];
      const together = ofLines + ofOrder - (ofLines * ofOrder) / 10_000;
      const areAlike = next(2) === 0;
      const lines = some.map((line) => {
        const percentage = share(areAlike ? ofLines : next(ofLines + 1));
        return { ...line, discount: { kind: discountKind.percentage, percentage } };
      });
      const discount: Discount = { kind: discountKind.percentage, percentage: share(ofOrder) };
      const order: DiscountableOrder = { currency: 'USD', lines, discount };
      for (const ceiling of [together, ofLines + ofOrder]) {
        expect(isAboveCeiling(order, share(ceiling)), label(order)).toBe(false);
      }
      const price = sum(lines.filter(isRented).map((line) => whole(line.price.amount)));
      const base = slowBase(lines);
      const shown = floor(price) - base + nearest(slowDiscount(whole(base), discount));
      const limit = times(price, { top: BigInt(together), bottom: 10_000n });
      shownAbove += isLess(limit, whole(shown)) ? 1 : 0;
    }
    expect(shownAbove).toBeGreaterThan(50);
  });

  it('add up to the minor unit, and no line goes below zero', () => {
    for (const order of orders(1_000, 47)) {
      const { lines, orderDiscount, rentalTotal, total } = discountOrder(order);
      const add = (amounts: Money[]) => amounts.reduce((all, { amount }) => all + amount, 0);
      const sums = {
        prices: add(lines.map(({ price }) => price)),
        lineDiscounts: add(lines.map(({ lineDiscount }) => lineDiscount)),
        shares: add(lines.map((line) => line.orderDiscountShare)),
      };
      const rentals = lines.filter((_, index) =>
        order.lines.slice(index, index + 1).some(isRented),
      );
      expect(add(rentals.map(({ remaining }) => remaining))).toBe(rentalTotal.amount);
      expect(sums.shares, label(order)).toBe(orderDiscount.amount);
      expect(total.amount, label(order)).toBe(sums.prices - sums.lineDiscounts - sums.shares);
      for (const { lineDiscount, orderDiscountShare, remaining } of lines) {
        const least = Math.min(lineDiscount.amount, orderDiscountShare.amount, remaining.amount);
        expect(least, label(order)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('never raise a total when they are higher', () => {
    const next = generator(53);
    const higher = (than: number) => share(Math.min(10_000, than + 1 + next(400)));
    const more = (discount: Discount | null): Discount | null =>
      discount?.kind === discountKind.percentage
        ? { ...discount, percentage: higher(discount.percentage.hundredthsOfPercent) }
        : { kind: discountKind.percentage, percentage: higher(0) };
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
    const zeros: Discount[] = [{ kind: discountKind.percentage, percentage: share(0) }, off(0)];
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

  /*
   * A unit that is left over goes by the part that a line lost, then by what is left of the line. So lines
   * that change places for it have the same left, and one unit moves from one to the other: the amounts
   * that remain are the same ones, and so is the tax on them at one rate.
   */
  it.each([67, 101])(
    'give the same totals and the same tax in another order of the lines, for 500 from %i',
    (seed) => {
      const next = generator(seed);
      const taxOf = ({ lines }: DiscountedOrder, rate: number) =>
        lines.map(({ remaining }) =>
          nearest(times(whole(remaining.amount), { top: BigInt(rate), bottom: 10_000n }), 'higher'),
        );
      const count = { moved: 0, sameLossOfUnequal: 0 };
      for (const order of orders(500, seed)) {
        const before = discountOrder(order);
        // The lines from one of them on, and then those before it, each part backwards or not.
        const places = order.lines.map((_, index) => index);
        const from = next(order.lines.length + 1);
        const parts = [places.slice(from), places.slice(0, from)];
        const shuffled = parts.flatMap((part) => (next(2) === 0 ? part : part.toReversed()));
        const lines = shuffled.flatMap((place) => order.lines.slice(place, place + 1));
        const after = discountOrder({ ...order, lines });
        for (const total of ['total', 'orderDiscount', 'rentalTotal'] as const) {
          expect(after[total], label(order)).toEqual(before[total]);
        }
        for (const rate of [500, 1_025]) {
          const [taxAfter, taxBefore] = [taxOf(after, rate), taxOf(before, rate)];
          expect(sum(taxAfter.map(whole)), label({ order, shuffled })).toEqual(
            sum(taxBefore.map(whole)),
          );
        }
        const lefts = order.lines.map((line) => (isRented(line) ? slowLeft(line) : 0));
        const base = BigInt(slowBase(order.lines));
        const lost = lefts.map((left) =>
          base === 0n ? 0n : (BigInt(before.orderDiscount.amount) * BigInt(left)) % base,
        );
        for (const [index, place] of shuffled.entries()) {
          const [one, other] = [before.lines[place], after.lines[index]];
          expect([other?.price, other?.lineDiscount]).toEqual([one?.price, one?.lineDiscount]);
          const change = Math.abs(
            (one?.orderDiscountShare.amount ?? 0) - (other?.orderDiscountShare.amount ?? 0),
          );
          const twins = lefts.filter((left) => left === lefts[place]).length;
          expect(change, label(order)).toBeLessThanOrEqual(twins > 1 ? 1 : 0);
          count.moved += change;
          count.sameLossOfUnequal += lost.some(
            (each, at) => each > 0n && each === lost[place] && lefts[at] !== lefts[place],
          )
            ? 1
            : 0;
        }
      }
      // Both happen. By the first, equal lines with different rates of tax can still change the tax.
      expect(Math.min(...Object.values(count)), label(count)).toBeGreaterThan(5);
    },
  );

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
