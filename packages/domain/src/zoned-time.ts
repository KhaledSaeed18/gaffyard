import type { Weekday } from '@gaffyard/contracts/opening-hours';

/*
 * Calendar and clock of a time zone. An instant is a number of milliseconds since 1970 in UTC, which is
 * what `Date.parse` makes of a timestamp of the contract. A time zone is an IANA name such as
 * `Asia/Dubai`. A value that is no instant, no day or no time zone throws a `RangeError`.
 *
 * Node.js 24 has no `Temporal`, so the zones come from `Intl`. The clock of the machine and its zone are
 * never read.
 */

const minuteLength = 60_000;
const utcDayLength = 86_400_000;
const minutesOnClock = 1440;

/** In the order of `Date.prototype.getUTCDay`. */
const weekdays: readonly Weekday[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

/** What a calendar and a clock on the wall show. */
interface LocalTime {
  /** Such as `2026-03-08`. String order is time order. */
  readonly day: string;
  /** Hours × 60 + minutes as the clock shows them, 0 to 1439, also on a day that is shorter or longer. */
  readonly minuteOfDay: number;
}

export function localTimeAt(instant: number, timeZone: string): LocalTime & { weekday: Weekday } {
  const clock = clockAt(instant, timeZone);
  const day = dayOf(clock);
  return {
    day,
    weekday: parseDay(day).weekday,
    minuteOfDay: Math.floor(sinceMidnight(clock) / minuteLength),
  };
}

/**
 * The instant at which the clock shows a local time. When clocks change, a local time can be missing or
 * be there twice:
 *
 * - A missing one moves forward by the length of the gap: 02:30 becomes 03:30.
 * - Of two, the first one counts.
 *
 * `Temporal` does the same unless told otherwise, and so does iCalendar, so another calendar with the
 * same rental shows the same time. It also makes 00:00 the first moment of its day in the zones that
 * change their clocks at midnight.
 */
export function instantOf({ day, minuteOfDay }: LocalTime, timeZone: string): number {
  if (!Number.isInteger(minuteOfDay) || minuteOfDay < 0 || minuteOfDay >= minutesOnClock) {
    throw new RangeError(`${minuteOfDay} is not a minute of a day`);
  }
  const clock = parseDay(day).midnight + minuteOfDay * minuteLength;
  // No zone is a whole day from UTC, so these two are the offsets before and after a change near `clock`.
  const before = clock - offsetAt(clock - utcDayLength, timeZone);
  const after = clock - offsetAt(clock + utcDayLength, timeZone);
  const isAfterChange = clockAt(before, timeZone) !== clock && clockAt(after, timeZone) === clock;
  return isAfterChange ? after : before;
}

/** Whether the clock is past this minute of the day, if only by a millisecond. At 18:00 sharp it is not past 18:00. */
export function isPastMinute(instant: number, minuteOfDay: number, timeZone: string): boolean {
  return sinceMidnight(clockAt(instant, timeZone)) > minuteOfDay * minuteLength;
}

/** Each day from the first to the last, with both. None when the last is before the first. */
export function daysFrom(first: string, last: string): string[] {
  const days: string[] = [];
  const end = parseDay(last).midnight;
  for (let { midnight } = parseDay(first); midnight <= end; midnight += utcDayLength) {
    days.push(dayOf(midnight));
  }
  return days;
}

/** Making a formatter takes more than ten times as long as using it. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone);
  if (known) {
    return known;
  }
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  formatters.set(timeZone, formatter);
  return formatter;
}

/**
 * What the clock in the zone shows, as the instant at which a clock in UTC shows the same. From there
 * on, every day has 24 hours and the arithmetic of the calendar is that of `Date` in UTC.
 */
function clockAt(instant: number, timeZone: string): number {
  const parts = formatterOf(timeZone).formatToParts(instant);
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    instant - Math.floor(instant / 1000) * 1000,
  );
}

function offsetAt(instant: number, timeZone: string): number {
  return clockAt(instant, timeZone) - instant;
}

function sinceMidnight(clock: number): number {
  return clock - Math.floor(clock / utcDayLength) * utcDayLength;
}

function dayOf(clock: number): string {
  return new Date(clock).toISOString().slice(0, 10);
}

function parseDay(day: string): { midnight: number; weekday: Weekday } {
  const midnight = Date.parse(`${day}T00:00:00.000Z`);
  const weekday = weekdays[new Date(midnight).getUTCDay()];
  // `Date.parse` makes 2 March of 2026-02-30.
  if (weekday === undefined || dayOf(midnight) !== day) {
    throw new RangeError(`${day} is not a day of the calendar`);
  }
  return { midnight, weekday };
}
