import { describe, expect, it } from 'vitest';
import {
  type BillingRules,
  billingFactor,
  chargeableDays,
  dayRule,
  type FactorTable,
} from './billing-factor.ts';
import type { RentalPeriod } from './rental-period.ts';

/*
 * The slow count goes through a rental in quarters of an hour, reads the clock with `Intl`, and writes
 * down what each day costs that begins. It knows no weeks, no table and no other module of the package.
 */

const losAngeles = 'America/Los_Angeles';
const dubai = 'Asia/Dubai';
const quarter = 900_000;
const hour = 4 * quarter;

/** The MINSTD generator: whole numbers below `limit` that are the same on every run. */
function generator(seed: number): (limit: number) => number {
  let state = seed;
  return (limit) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
}

type Next = ReturnType<typeof generator>;

interface Shown {
  readonly day: string;
  readonly weekday: string;
  readonly minutes: number;
}

/** What the clock shows in each quarter of an hour of the year from February 2027 on. */
const shown = new Map(
  [losAngeles, dubai].map((timeZone) => {
    const clock = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const first = Date.parse('2027-02-01T00:00Z');
    const quarters = Array.from({ length: 4 * 24 * 365 }, (_, index) => first + index * quarter);
    return [
      timeZone,
      new Map(quarters.map((instant) => [instant, read(clock.format(instant))])),
    ] as const;
  }),
);

/** Such as `Fri, 22/01/2027, 16:00`. */
function read(text: string): Shown {
  const [weekday = '', day = '', time = ''] = text.split(', ');
  const [hours, minutes] = time.split(':');
  return { day, weekday, minutes: Number(hours) * 60 + Number(minutes) };
}

function shownAt(instant: number, timeZone: string): Shown {
  const now = shown.get(timeZone)?.get(instant);
  if (!now) {
    throw new Error(`${new Date(instant).toISOString()} was not read from the clock`);
  }
  return now;
}

/** How much later than on other days a time comes: by an hour, when the clock goes from 02:00 to 03:00. */
function delayOf(minutes: number, day: string, timeZone: string): number {
  const isSkipped =
    timeZone === losAngeles && day === '14/03/2027' && Math.floor(minutes / 60) === 2;
  return isSkipped ? 60 : 0;
}

/** The weekday on which each chargeable day begins. */
function slowDays({ start, end }: RentalPeriod, rules: BillingRules, timeZone: string): string[] {
  const pickup = shownAt(start, timeZone);
  const seen = new Set([pickup.day]);
  const days = [pickup.weekday];
  for (let instant = start; instant < end; instant += quarter) {
    // What is shown just after this quarter has begun, when the gear is still away.
    const now = shownAt(instant, timeZone);
    const limit = rules.dayRule === dayRule.periodsOf24Hours ? pickup.minutes : rules.cutOffMinute;
    const isOver = now.minutes >= limit + delayOf(limit, now.day, timeZone);
    const counts =
      isOver ||
      (rules.dayRule === dayRule.calendarDays && shownAt(end - quarter, timeZone).day !== now.day);
    if (counts && !seen.has(now.day)) {
      seen.add(now.day);
      days.push(now.weekday);
    }
  }
  return days;
}

/** Adds up what each day costs more than the days before it. */
function slowSum(days: number, factors: FactorTable): number {
  let sum = 0;
  let inWeek = 0;
  for (let day = 0; day < days; day += 1) {
    const upTo = (count: number) => (count === 0 ? 0 : Math.min(...factors.slice(count - 1)));
    sum += upTo(inWeek + 1) - upTo(inWeek);
    inWeek = (inWeek + 1) % 7;
  }
  return sum;
}

function slowFactor(period: RentalPeriod, rules: BillingRules, timeZone: string): number {
  const days = slowDays(period, rules, timeZone);
  const plain = slowSum(days.length, rules.factors);
  if (rules.dayRule === dayRule.periodsOf24Hours || rules.weekend === null) {
    return plain;
  }
  const { weekday, minutes } = shownAt(period.start, timeZone);
  const isOnWeekend =
    weekday === 'Sat' ||
    weekday === 'Sun' ||
    (weekday === 'Fri' && minutes >= rules.weekend.fromMinute);
  if (!isOnWeekend) {
    return plain;
  }
  const monday = days.indexOf('Mon');
  const after = monday === -1 ? 0 : days.length - monday;
  return Math.min(plain, rules.weekend.factor + slowSum(after, rules.factors));
}

function someFactors(next: Next): FactorTable {
  const one = 50 + 25 * next(4);
  const two = one + 25 * next(5);
  const three = two + 25 * next(5);
  const four = three + 25 * next(4);
  const five = four + 25 * next(4);
  const six = five + 25 * next(4);
  // Now and then less than the days before it, which a house can enter by mistake.
  const week = Math.max(25, six + 25 * (next(8) - 4));
  return [one, two, three, four, five, six, week];
}

function someRules(next: Next): BillingRules {
  const factors = someFactors(next);
  if (next(3) === 0) {
    return { dayRule: dayRule.periodsOf24Hours, factors };
  }
  return {
    dayRule: dayRule.calendarDays,
    cutOffMinute: 15 * next(4 * 24),
    weekend:
      next(4) === 0 ? null : { fromMinute: 12 * 60 + 15 * next(24), factor: 50 + 25 * next(6) },
    factors,
  };
}

/** The Sundays on which the clocks change in Los Angeles, at 00:00 there. */
const changes = [
  { sunday: Date.parse('2027-03-14T08:00Z'), hour: 2 },
  { sunday: Date.parse('2027-11-07T07:00Z'), hour: 1 },
] as const;

/** Two weeks before a change of the clocks to two weeks after it. Half of them are from Friday to Sunday. */
function somePickup(next: Next, timeZone: string): number {
  const { sunday } = changes[next(2)] ?? changes[0];
  const isOnWeekend = next(2) === 0;
  for (;;) {
    const instant = sunday + quarter * (next(4 * 24 * 28) - 4 * 24 * 14);
    const { weekday } = shownAt(instant, timeZone);
    if (!isOnWeekend || ['Fri', 'Sat', 'Sun'].includes(weekday)) {
      return instant;
    }
  }
}

interface Case {
  readonly rules: BillingRules;
  readonly timeZone: string;
  readonly start: number;
  readonly end: number;
  readonly label: string;
}

function cases(count: number, seed: number): Case[] {
  const next = generator(seed);
  return Array.from({ length: count }, (_, index) => {
    const rules = someRules(next);
    const timeZone = next(3) === 0 ? dubai : losAngeles;
    const start = somePickup(next, timeZone);
    const end = start + quarter * (1 + next(next(2) === 0 ? 4 * 24 * 5 : 4 * 24 * 40));
    const times = [start, end].map((instant) => new Date(instant).toISOString()).join(' to ');
    return { rules, timeZone, start, end, label: `${index}: ${times} ${JSON.stringify(rules)}` };
  });
}

/**
 * Rentals that end on the Sunday of a change by 06:00. The pickup time and the cut-off time are in the hour
 * that the clock skips or shows twice.
 */
function casesAtChange(count: number, seed: number): Case[] {
  const next = generator(seed);
  return Array.from({ length: count }, (_, index) => {
    const change = changes[index % 2] ?? changes[0];
    const minutes = change.hour * 60 + 15 * next(4);
    const some = someRules(next);
    const rules = 'cutOffMinute' in some ? { ...some, cutOffMinute: minutes } : some;
    const start = change.sunday - 24 * hour * (1 + next(3)) + minutes * 60_000;
    const end = change.sunday + quarter * (1 + next(4 * 6));
    const times = [start, end].map((instant) => new Date(instant).toISOString()).join(' to ');
    const label = `${index}: ${times} ${JSON.stringify(rules)}`;
    return { rules, timeZone: losAngeles, start, end, label };
  });
}

function expectSlowCount({ rules, timeZone, label, ...period }: Case): boolean {
  const { chargeableDays: days, factor, isWeekendRate } = billingFactor(period, rules, timeZone);
  expect(days, label).toBe(slowDays(period, rules, timeZone).length);
  expect(factor, label).toBe(slowFactor(period, rules, timeZone));
  expect(isWeekendRate, label).toBe(factor < slowSum(days, rules.factors));
  return isWeekendRate;
}

describe('the billing factor of generated rentals', () => {
  // In four parts, because one test may take five seconds, and CI is ten times slower than a laptop.
  it.each([20_261_227, 20_261_228, 20_261_229, 20_261_230])(
    'is that of a slow count, for 250 rentals from %i, the same on every run',
    (seed) => {
      const weekendRates = cases(250, seed).filter(expectSlowCount);
      // Otherwise the cases would say little about the rule.
      expect(weekendRates.length).toBeGreaterThan(12);
    },
  );

  it('is that of a slow count on the days on which the clocks change, for 600 rentals', () => {
    for (const rental of casesAtChange(600, 23)) {
      expectSlowCount(rental);
    }
  });

  it('never falls when the gear comes back later, at every house', () => {
    for (const { rules, timeZone, label, start, end } of [
      ...cases(400, 7),
      ...casesAtChange(200, 29),
    ]) {
      const now = billingFactor({ start, end }, rules, timeZone);
      for (const more of [quarter, hour, 5 * hour, 24 * hour, 100 * hour]) {
        const longer = billingFactor({ start, end: end + more }, rules, timeZone);
        expect(longer.factor, label).toBeGreaterThanOrEqual(now.factor);
        expect(longer.chargeableDays, label).toBeGreaterThanOrEqual(now.chargeableDays);
      }
    }
  });

  // Not so with a weekend that costs less than one day does, which is all that a Monday before the cut-off
  // time costs. One day never costs more than the week.
  // Nor with periods of 24 hours, for which the next test has the exceptions.
  it('never falls when the gear is picked up earlier, at a house that counts calendar days', () => {
    let compared = 0;
    for (const { rules, timeZone, label, start, end } of [
      ...cases(400, 11),
      ...casesAtChange(200, 31),
    ]) {
      const isPeriodHouse = rules.dayRule === dayRule.periodsOf24Hours;
      const oneDay = Math.min(rules.factors[0], rules.factors[6]);
      if (!isPeriodHouse && (rules.weekend === null || rules.weekend.factor >= oneDay)) {
        const now = billingFactor({ start, end }, rules, timeZone).factor;
        for (const more of [quarter, hour, 5 * hour, 24 * hour, 100 * hour]) {
          const longer = billingFactor({ start: start - more, end }, rules, timeZone).factor;
          expect(longer, label).toBeGreaterThanOrEqual(now);
          compared += 1;
        }
      }
    }
    expect(compared).toBeGreaterThan(500);
  });

  /*
   * Two cases only. A pickup on Saturday 02:45, which Sunday skips, costs less than one at 03:00, with a
   * return on Sunday 03:15, 03:30 or 03:45. A pickup on Sunday at the first 01:45 costs less than one at the
   * second 01:00, with a return on Monday 01:15, 01:30 or 01:45.
   *
   * Tried is each quarter of an hour, with pickups from Saturday 00:00 and returns in the 30 hours after
   * Sunday 00:00. One quarter earlier is enough, because a fall over a longer time has one of these in it.
   */
  it.each([
    [
      'March, hours 0 to 10',
      changes[0].sunday,
      0,
      [
        '2027-03-13T11:00:00.000Z to 2027-03-14T10:15:00.000Z',
        '2027-03-13T11:00:00.000Z to 2027-03-14T10:30:00.000Z',
        '2027-03-13T11:00:00.000Z to 2027-03-14T10:45:00.000Z',
      ],
    ],
    ['March, hours 10 to 20', changes[0].sunday, 10, []],
    ['March, hours 20 to 30', changes[0].sunday, 20, []],
    ['November, hours 0 to 10', changes[1].sunday, 0, []],
    ['November, hours 10 to 20', changes[1].sunday, 10, []],
    [
      'November, hours 20 to 30',
      changes[1].sunday,
      20,
      [
        '2027-11-07T09:00:00.000Z to 2027-11-08T09:15:00.000Z',
        '2027-11-07T09:00:00.000Z to 2027-11-08T09:30:00.000Z',
        '2027-11-07T09:00:00.000Z to 2027-11-08T09:45:00.000Z',
      ],
    ],
  ])(
    'falls with an earlier pickup, in periods of 24 hours, only as listed: %s',
    (_, sunday, from, expected) => {
      const rules: BillingRules = {
        dayRule: dayRule.periodsOf24Hours,
        factors: [100, 200, 300, 400, 500, 600, 700],
      };
      const falls: string[] = [];
      const until = sunday + (from + 10) * hour;
      for (let end = sunday + from * hour + quarter; end <= until; end += quarter) {
        let earlier = chargeableDays({ start: sunday - 24 * hour, end }, rules, losAngeles);
        for (let start = sunday - 24 * hour + quarter; start < end; start += quarter) {
          const now = chargeableDays({ start, end }, rules, losAngeles);
          if (now > earlier) {
            falls.push([start, end].map((instant) => new Date(instant).toISOString()).join(' to '));
          }
          earlier = now;
        }
      }
      expect(falls).toEqual(expected);
    },
  );

  it('is never above that of the full weeks around the rental, and never below that of one day', () => {
    for (const { rules, timeZone, label, ...period } of cases(400, 13)) {
      const { factor } = billingFactor(period, rules, timeZone);
      const days = chargeableDays(period, rules, timeZone);
      const [one, , , , , , week] = rules.factors;
      const weekend = 'weekend' in rules && rules.weekend ? rules.weekend.factor : one;
      expect(factor, label).toBeLessThanOrEqual(Math.ceil(days / 7) * week);
      expect(factor, label).toBeGreaterThanOrEqual(Math.min(one, week, weekend));
    }
  });

  it('is never higher with a weekend rule than without one', () => {
    for (const { rules, timeZone, label, ...period } of cases(400, 17)) {
      if (rules.dayRule === dayRule.calendarDays) {
        const without = billingFactor(period, { ...rules, weekend: null }, timeZone);
        const { factor } = billingFactor(period, rules, timeZone);
        expect(factor, label).toBeLessThanOrEqual(without.factor);
      }
    }
  });
});
