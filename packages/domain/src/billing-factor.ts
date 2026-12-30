import type { Weekday } from '@gaffyard/contracts/opening-hours';
import { count24HourPeriods, type RentalPeriod } from './rental-period.ts';
import { daysReached, instantOf, localTimeAt } from './zoned-time.ts';

/*
 * How many day rates a rental costs (doc 02, section 5, rules 1 to 6).
 *
 * The cut-off time and the time at which the weekend begins are instants, and a return or a pickup is
 * compared with them. `isPastMinute` must not be used for that: it reads the clock, which can show an
 * earlier time again after the instant has passed. With a cut-off at 01:30, the second 01:20 of a night in
 * which the clocks go back would then cost no day.
 */

export const billingErrorCode = {
  invalidPeriod: 'invalid_period',
  invalidCutOff: 'invalid_cut_off',
  invalidFactors: 'invalid_factors',
  invalidWeekend: 'invalid_weekend',
  weekendNeedsCalendarDays: 'weekend_needs_calendar_days',
} as const;

type BillingErrorCode = (typeof billingErrorCode)[keyof typeof billingErrorCode];

/** Thrown when a rental or the rules of a house have no billing factor. Callers branch on `code` (rule D8). */
export class BillingError extends Error {
  override readonly name = 'BillingError';
  readonly code: BillingErrorCode;

  constructor(code: BillingErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** The factor of one day rate. Factors are whole hundredths: 1.5 days are 150, and none is ever a fraction. */
export const oneDayRate = 100;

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

/**
 * How a house counts days. Only one that counts calendar days can have a weekend rule: periods do not end
 * with a day.
 */
export type DayRules =
  | {
      readonly dayRule: typeof dayRule.calendarDays;
      /** A return on a day counts that day only after this minute of it. */
      readonly cutOffMinute: number;
      readonly weekend: WeekendRule | null;
    }
  | { readonly dayRule: typeof dayRule.periodsOf24Hours };

/** The rules of the house for days, with the table of one line: another line can have another table. */
export type BillingRules = DayRules & { readonly factors: FactorTable };

/** The factor, and how it came about, which is kept on the line. */
export interface BillingFactor {
  readonly chargeableDays: number;
  readonly factor: number;
  /** Whether the weekend rule made it lower than the table does. Not when both give the same. */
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

/**
 * At least one, because no rental is free. A period that does not end after its start is refused. For the
 * days up to the real return, counted from the agreed pickup, that can happen: gear that is back before
 * the agreed pickup has no late day, and the caller says so without asking here.
 */
export function chargeableDays(period: RentalPeriod, rules: DayRules, timeZone: string): number {
  refusePeriod(period);
  refuseDayRules(rules);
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
  const { day, weekday } = localTimeAt(pickup, timeZone);
  const isTooEarly =
    weekday === 'friday' && pickup < instantOf({ day, minuteOfDay: weekend.fromMinute }, timeZone);
  const weekendDays = weekendDaysFrom[weekday];
  if (weekendDays === undefined || isTooEarly) {
    return factorOf(days, factors);
  }
  return weekend.factor + factorOf(Math.max(0, days - weekendDays), factors);
}

function refusePeriod({ start, end }: RentalPeriod): void {
  if (!(end > start && Number.isFinite(end - start))) {
    throw new BillingError(
      billingErrorCode.invalidPeriod,
      `A rental ends at an instant after its start, got ${start} to ${end}`,
    );
  }
}

function refuseDayRules(rules: DayRules): void {
  if (rules.dayRule === dayRule.periodsOf24Hours) {
    // The type lets it through when the rules are not written out where they are passed.
    if ('weekend' in rules && rules.weekend) {
      throw new BillingError(
        billingErrorCode.weekendNeedsCalendarDays,
        'A house that counts periods of 24 hours has no weekend rule',
      );
    }
    return;
  }
  if (!isMinuteOfDay(rules.cutOffMinute)) {
    throw new BillingError(
      billingErrorCode.invalidCutOff,
      `A cut-off time is a minute of the day from 0 to 1439, got ${rules.cutOffMinute}`,
    );
  }
  if (
    rules.weekend &&
    !(isFactor(rules.weekend.factor) && isMinuteOfDay(rules.weekend.fromMinute))
  ) {
    throw new BillingError(
      billingErrorCode.invalidWeekend,
      `A weekend rule has a minute of the day and a factor above zero, got ${rules.weekend.fromMinute} and ${rules.weekend.factor}`,
    );
  }
}

/** With a factor that falls, more days would cost less. That of the week may be lower than those before it. */
function refuseFactors(factors: FactorTable): void {
  const [one, two, three, four, five, six] = factors;
  // The type counts the entries, but not in data that comes from elsewhere.
  const isWeek = factors.length === 7;
  const isRising = one <= two && two <= three && three <= four && four <= five && five <= six;
  if (!(isWeek && factors.every(isFactor) && isRising)) {
    throw new BillingError(
      billingErrorCode.invalidFactors,
      `A table has seven factors, whole hundredths above zero that do not fall from 1 to 6 days, got ${factors.join(', ')}`,
    );
  }
}

function isMinuteOfDay(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < 1440;
}

function isFactor(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}
