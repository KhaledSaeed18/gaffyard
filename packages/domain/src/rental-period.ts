import type { Weekday } from '@gaffyard/contracts/opening-hours';
import { daysFrom, instantOf, isPastMinute, localTimeAt } from './zoned-time.ts';

const minuteLength = 60_000;

/** Half-open (rule T8): the equipment is back at `end`. Both are instants as in `zoned-time.ts`. */
export interface RentalPeriod {
  readonly start: number;
  readonly end: number;
}

export const rentalPeriodProblem = {
  /** Never a rental, whoever asks for it. */
  endNotAfterStart: 'end_not_after_start',
  /** A fact: whether staff may enter a rental that has begun is decided by the caller. */
  startInPast: 'start_in_past',
} as const;

type RentalPeriodProblem = (typeof rentalPeriodProblem)[keyof typeof rentalPeriodProblem];

/** All that is wrong with a period, or nothing. */
export function rentalPeriodProblems(
  { start, end }: RentalPeriod,
  now: number,
): RentalPeriodProblem[] {
  const problems: RentalPeriodProblem[] = [];
  // Not `end <= start`, which a value that is no number would pass.
  if (!(end > start)) {
    problems.push(rentalPeriodProblem.endNotAfterStart);
  }
  if (start < now) {
    problems.push(rentalPeriodProblem.startInPast);
  }
  return problems;
}

/** Opening and closing minute of each day of a normal week, or `null` for a closed day. */
type OpeningMinutes = Readonly<
  Record<Weekday, { readonly opens: number; readonly closes: number } | null>
>;

export const openingHoursProblem = {
  closedThatDay: 'closed_that_day',
  outsideOpeningHours: 'outside_opening_hours',
} as const;

type OpeningHoursProblem = (typeof openingHoursProblem)[keyof typeof openingHoursProblem];

/**
 * Why a location is not open at a pickup or a return, or `null` when it is. The minutes of opening and of
 * closing belong to the opening hours: whoever comes at 18:00 sharp is not late for 18:00. The owner has
 * not confirmed the second one yet (doc 02, section 4).
 *
 * A fact and no refusal: who may still book such a time is a policy.
 */
export function openingHoursProblemAt(
  instant: number,
  openingMinutes: OpeningMinutes,
  timeZone: string,
): OpeningHoursProblem | null {
  const { weekday, minuteOfDay } = localTimeAt(instant, timeZone);
  const hours = openingMinutes[weekday];
  if (hours === null) {
    return openingHoursProblem.closedThatDay;
  }
  return minuteOfDay < hours.opens || isPastMinute(instant, hours.closes, timeZone)
    ? openingHoursProblem.outsideOpeningHours
    : null;
}

/**
 * The calendar days in the zone that a period has a part of, in order. A return at 00:00 has no part of
 * the day that begins then. A period that does not end after its start has none.
 */
export function calendarDaysOf({ start, end }: RentalPeriod, timeZone: string): string[] {
  refuseEndless({ start, end });
  if (end <= start) {
    return [];
  }
  // The last moment of the period, because `end` is the first one after it.
  return daysFrom(localTimeAt(start, timeZone).day, localTimeAt(end - 1, timeZone).day);
}

/**
 * How many periods of 24 hours have begun. A period lasts from a time on the clock to the same time on the
 * next day, and so 23 or 25 hours when the clocks change in between (DEC-60). Of a time that the clock
 * shows twice, the first one begins the next period.
 */
export function count24HourPeriods({ start, end }: RentalPeriod, timeZone: string): number {
  refuseEndless({ start, end });
  if (end <= start) {
    return 0;
  }
  const { day, minuteOfDay } = localTimeAt(start, timeZone);
  const intoTheMinute = start - Math.floor(start / minuteLength) * minuteLength;
  return daysFrom(day, localTimeAt(end, timeZone).day).filter(
    (next) => instantOf({ day: next, minuteOfDay }, timeZone) + intoTheMinute < end,
  ).length;
}

function refuseEndless({ start, end }: RentalPeriod): void {
  if (!Number.isFinite(end - start)) {
    throw new RangeError('A rental period starts and ends at an instant');
  }
}

/** Time before and after a rental in which its equipment is cleaned, charged and inspected (doc 02). */
export interface Buffers {
  readonly beforeMinutes: number;
  readonly afterMinutes: number;
}

/**
 * What a reservation keeps from others: `[start − buffer before, end + buffer after)`. A buffer is time
 * that passes, so 24 hours can end at another time of the clock (DEC-58).
 */
export function blockedWindow(
  { start, end }: RentalPeriod,
  { beforeMinutes, afterMinutes }: Buffers,
): RentalPeriod {
  if (![beforeMinutes, afterMinutes].every((minutes) => minutes >= 0 && Number.isFinite(minutes))) {
    throw new RangeError('A buffer is a number of minutes');
  }
  // Its buffers could hide such a rental: 01:00 to 00:00 would block 01:00 to 04:00.
  if (!(end > start)) {
    throw new RangeError('A rental period ends after its start');
  }
  return {
    start: start - beforeMinutes * minuteLength,
    end: end + afterMinutes * minuteLength,
  };
}
