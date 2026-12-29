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

const clocks = new Map(
  [losAngeles, dubai].map((timeZone) => [
    timeZone,
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }),
  ]),
);

function shownAt(instant: number, timeZone: string): Shown {
  // `Fri, 22/01/2027, 16:00`
  const [weekday = '', day = '', time = ''] = (clocks.get(timeZone)?.format(instant) ?? '').split(
    ', ',
  );
  const [hours, minutes] = time.split(':');
  return { day, weekday, minutes: Number(hours) * 60 + Number(minutes) };
}

/** The weekday on which each chargeable day begins. */
function slowDays({ start, end }: RentalPeriod, rules: BillingRules, timeZone: string): string[] {
  const pickup = shownAt(start, timeZone);
  const seen = new Set([pickup.day]);
  const days = [pickup.weekday];
  for (let instant = start; instant < end; instant += quarter) {
    // What is shown just after this quarter has begun, when the gear is still away.
    const now = shownAt(instant, timeZone);
    const counts =
      rules.dayRule === dayRule.periodsOf24Hours
        ? now.minutes >= pickup.minutes
        : now.minutes >= rules.cutOffMinute || shownAt(end - 1, timeZone).day !== now.day;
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
    cutOffMinute: 7 * 60 + 15 * next(24),
    weekend:
      next(4) === 0 ? null : { fromMinute: 12 * 60 + 15 * next(24), factor: 50 + 25 * next(9) },
    factors,
  };
}

/**
 * From 05:00 to 22:45 on the clock, in the weeks before, in and after a change of the clocks. Half of them
 * are on a Friday, Saturday or Sunday.
 */
function somePickup(next: Next, timeZone: string): number {
  const first = Date.parse(next(2) === 0 ? '2027-02-22T00:00Z' : '2027-10-18T00:00Z');
  const isOnWeekend = next(2) === 0;
  for (;;) {
    const instant = first + quarter * next(4 * 24 * 28);
    const { weekday, minutes } = shownAt(instant, timeZone);
    const fits = !isOnWeekend || ['Fri', 'Sat', 'Sun'].includes(weekday);
    if (fits && minutes >= 5 * 60 && minutes < 23 * 60) {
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

describe('the billing factor of generated rentals', () => {
  it('is that of a slow count, for 1,000 rentals, the same on every run', () => {
    let weekendRates = 0;
    for (const { rules, timeZone, label, ...period } of cases(1_000, 20_261_227)) {
      const {
        chargeableDays: days,
        factor,
        isWeekendRate,
      } = billingFactor(period, rules, timeZone);
      expect(days, label).toBe(slowDays(period, rules, timeZone).length);
      expect(factor, label).toBe(slowFactor(period, rules, timeZone));
      expect(isWeekendRate, label).toBe(factor < slowSum(days, rules.factors));
      weekendRates += isWeekendRate ? 1 : 0;
    }
    // Otherwise the cases would say little about the rule.
    expect(weekendRates).toBeGreaterThan(50);
  });

  it('never falls when the gear stays away longer', () => {
    for (const { rules, timeZone, label, start, end } of cases(400, 7)) {
      const now = billingFactor({ start, end }, rules, timeZone);
      for (const more of [quarter, hour, 5 * hour, 24 * hour, 100 * hour]) {
        const longer = billingFactor({ start, end: end + more }, rules, timeZone);
        expect(longer.factor, label).toBeGreaterThanOrEqual(now.factor);
        expect(longer.chargeableDays, label).toBeGreaterThanOrEqual(now.chargeableDays);
      }
    }
  });

  it('never falls when a house that counts calendar days gives the gear out earlier', () => {
    for (const { rules, timeZone, label, start, end } of cases(400, 11)) {
      if (rules.dayRule === dayRule.calendarDays) {
        const now = billingFactor({ start, end }, rules, timeZone).factor;
        for (const more of [quarter, hour, 5 * hour, 24 * hour, 100 * hour]) {
          const longer = billingFactor({ start: start - more, end }, rules, timeZone).factor;
          expect(longer, label).toBeGreaterThanOrEqual(now);
        }
      }
    }
  });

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
