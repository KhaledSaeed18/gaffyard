import type { Weekday } from '@gaffyard/contracts/opening-hours';
import { count24HourPeriods, type RentalPeriod } from './rental-period.ts';
import { daysReached, instantOf, localTimeAt } from './zoned-time.ts';

/*
 * How many day rates a rental costs (doc 02, section 5, rules 1 to 6). A factor is a whole number of
 * hundredths, so that 1.5 days are 150 and nothing is ever a fraction.
 *
 * The cut-off time and the time at which the weekend begins are instants, and a return or a pickup is
 * compared with them. `isPastMinute` must not be used for that: it reads the clock, which can show an
 * earlier time again after the instant has passed. With a cut-off at 01:30, the second 01:20 of a night in
 * which the clocks go back would then cost no day.
 */

/** The factors for 1, 2, 3, 4, 5, 6 and 7 chargeable days. */
export type FactorTable = readonly [
  one: number,
  two: number,
  three: number,
  four: number,
  five: number,
  six: number,
  week: number,
];

/** Friday from a minute of the day on, Saturday and Sunday are billed together. */
interface WeekendRule {
  readonly fromMinute: number;
  readonly factor: number;
}

export const dayRule = {
  calendarDays: 'calendar_days',
  periodsOf24Hours: 'periods_of_24_hours',
} as const;

/** Only a house that counts calendar days can have a weekend rule: periods do not end with a day. */
export type BillingRules = { readonly factors: FactorTable } & (
  | {
      readonly dayRule: typeof dayRule.calendarDays;
      /** A return on a day counts that day only after this minute of it. */
      readonly cutOffMinute: number;
      readonly weekend: WeekendRule | null;
    }
  | { readonly dayRule: typeof dayRule.periodsOf24Hours }
);

/** The factor, and how it came about, which is kept on the line. */
export interface BillingFactor {
  readonly chargeableDays: number;
  readonly factor: number;
  /** Whether the weekend rule made it lower than the table does. */
  readonly isWeekendRate: boolean;
}

export function billingFactor(
  period: RentalPeriod,
  rules: BillingRules,
  timeZone: string,
): BillingFactor {
  refuseFactors(rules.factors);
  const days = chargeableDays(period, rules, timeZone);
  const byTable = factorOf(days, rules.factors);
  const byWeekend =
    rules.dayRule === dayRule.calendarDays && rules.weekend !== null
      ? factorWithWeekend(days, period.start, timeZone, rules.weekend, rules.factors)
      : byTable;
  return {
    chargeableDays: days,
    factor: Math.min(byTable, byWeekend),
    isWeekendRate: byWeekend < byTable,
  };
}

/** At least one, because no rental is free. */
export function chargeableDays(
  period: RentalPeriod,
  rules: BillingRules,
  timeZone: string,
): number {
  if (period.end <= period.start) {
    throw new RangeError('A rental period ends after its start');
  }
  if (rules.dayRule === dayRule.periodsOf24Hours) {
    return count24HourPeriods(period, timeZone);
  }
  // The day of the pickup, and each later one whose cut-off time was before the return. One that ends with a
  // return at 00:00 is among them, whatever its cut-off time is.
  const { day } = localTimeAt(period.start, timeZone);
  return daysReached({ day, minuteOfDay: rules.cutOffMinute }, period.end, timeZone);
}

/** Full weeks, and what remains from the top of the table. A part of a week never costs more than the week. */
function factorOf(days: number, factors: FactorTable): number {
  const week = factors[6];
  const remaining = factors.slice(0, days % 7).at(-1) ?? 0;
  return Math.floor(days / 7) * week + Math.min(remaining, week);
}

/** The days that a rental has until Monday, if it begins on that day. */
const weekendDaysFrom: Partial<Record<Weekday, number>> = { friday: 3, saturday: 2, sunday: 1 };

function factorWithWeekend(
  days: number,
  pickup: number,
  timeZone: string,
  weekend: WeekendRule,
  factors: FactorTable,
): number {
  refuseWeekend(weekend);
  const { day, weekday } = localTimeAt(pickup, timeZone);
  const isTooEarly =
    weekday === 'friday' && pickup < instantOf({ day, minuteOfDay: weekend.fromMinute }, timeZone);
  const weekendDays = weekendDaysFrom[weekday];
  if (weekendDays === undefined || isTooEarly) {
    return factorOf(days, factors);
  }
  return weekend.factor + factorOf(Math.max(0, days - weekendDays), factors);
}

/** With a factor that falls, more days would cost less. That of the week may be lower than those before it. */
function refuseFactors(factors: FactorTable): void {
  const [one, two, three, four, five, six] = factors;
  const isRising = one <= two && two <= three && three <= four && four <= five && five <= six;
  if (!(factors.every(isFactor) && isRising)) {
    throw new RangeError(
      'Factors are whole hundredths above zero that do not fall from 1 to 6 days',
    );
  }
}

function refuseWeekend({ fromMinute, factor }: WeekendRule): void {
  if (!(isFactor(factor) && Number.isInteger(fromMinute) && fromMinute >= 0 && fromMinute < 1440)) {
    throw new RangeError('A weekend rule has a minute of the day and a factor above zero');
  }
}

function isFactor(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}
