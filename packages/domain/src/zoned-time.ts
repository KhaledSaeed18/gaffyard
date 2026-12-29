import type { Weekday } from '@gaffyard/contracts/opening-hours';

/*
 * Calendar and clock of a time zone. An instant is a number of milliseconds since 1970 in UTC, which is
 * what `Date.parse` makes of a timestamp of the contract. Days and instants are in the years 1000 to
 * 9999, and a value that is none throws a `RangeError`.
 *
 * A time zone is whatever `Intl` knows. That is more than the contract of a tenant lets through, which is
 * an IANA name such as `Asia/Dubai`: `Intl` also takes `+04:00` and `asia/dubai`.
 *
 * Node.js 24 has no `Temporal`, so the zones come from `Intl`. The clock of the machine and its zone are
 * never read. How current the zones are is a known limit (DEC-58).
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
  const clock = calendarClockAt(instant, timeZone);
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
 * same rental shows the same time (DEC-58). It also makes 00:00 the first moment of its day in the zones
 * that change their clocks at midnight.
 */
export function instantOf({ day, minuteOfDay }: LocalTime, timeZone: string): number {
  if (!Number.isInteger(minuteOfDay) || minuteOfDay < 0 || minuteOfDay >= minutesOnClock) {
    throw new RangeError(`${minuteOfDay} is not a minute of a day`);
  }
  return firstInstantAt(parseDay(day).midnight + minuteOfDay * minuteLength, timeZone);
}

/** The same for a clock as in `clockAt`. */
function firstInstantAt(clock: number, timeZone: string): number {
  // No zone is a whole day from UTC, so these two are the offsets before and after a change near `clock`.
  const before = clock - offsetAt(clock - utcDayLength, timeZone);
  const after = clock - offsetAt(clock + utcDayLength, timeZone);
  const isAfterChange = clockAt(before, timeZone) !== clock && clockAt(after, timeZone) === clock;
  return isAfterChange ? after : before;
}

/**
 * On how many days the clock has shown a time before `end`. The first day always counts, and the days after
 * it are those of the calendar. The time of a day is an instant as `instantOf` gives it, so a later `end`
 * never gives fewer days, also when the clock goes back over midnight and a date is there twice.
 */
export function daysReached(
  { day, minuteOfDay }: LocalTime,
  end: number,
  timeZone: string,
): number {
  // Refuses an end that is not in the years of this module.
  calendarClockAt(end, timeZone);
  const first = instantOf({ day, minuteOfDay }, timeZone);
  const clock = parseDay(day).midnight + minuteOfDay * minuteLength;
  // No clock changes by more than a day, so all but the last two days have surely been reached. Without this,
  // a return in the year 9999 would read the clock of each day until then.
  let days = Math.max(1, Math.floor((end - first) / utcDayLength) - 1);
  while (firstInstantAt(clock + days * utcDayLength, timeZone) < end) {
    days += 1;
  }
  return days;
}

/** Whether the clock is past this minute of the day, if only by a millisecond. At 18:00 sharp it is not past 18:00. */
export function isPastMinute(instant: number, minuteOfDay: number, timeZone: string): boolean {
  return sinceMidnight(calendarClockAt(instant, timeZone)) > minuteOfDay * minuteLength;
}

/**
 * Each day from the first to the last, with both. None when the last is before the first.
 *
 * These are the days of the calendar. Apia had no 30 December 2011, which is listed all the same, and
 * St John's went back from 7 to 6 November in 2010 for an hour.
 */
export function daysFrom(first: string, last: string): string[] {
  const days: string[] = [];
  const end = parseDay(last).midnight;
  for (let { midnight } = parseDay(first); midnight <= end; midnight += utcDayLength) {
    days.push(dayOf(midnight));
  }
  return days;
}

const timeOfDay = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

/** The minute of the day of a time as the contract writes it, such as 510 for `08:30`. */
export function minuteOf(time: string): number {
  if (!timeOfDay.test(time)) {
    throw new RangeError(`${time} is not a time of day`);
  }
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

/** Making a formatter takes more than ten times as long as using it. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone);
  if (known) {
    return known;
  }
  // Without a zone, `Intl` takes that of the machine. The type does not stop code that is not typed.
  if (typeof timeZone !== 'string') {
    throw new RangeError('A time zone has a name');
  }
  // A locale, a calendar and digits by name, or those of the machine count. In Thailand the year would be
  // 2569. The tests notice that only on such a machine, and no run of CI is one.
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

/** The same, but only within the years that this module knows. */
function calendarClockAt(instant: number, timeZone: string): number {
  const clock = clockAt(instant, timeZone);
  // `Intl` writes the year 26 as 26, which `Date.UTC` reads as 1926, and 1875 BC as 1875. Such a clock is
  // centuries away from its instant.
  if (!isInCalendar(clock) || Math.abs(clock - instant) > utcDayLength) {
    throw new RangeError(`${instant} is not in the years 1000 to 9999`);
  }
  return clock;
}

function isInCalendar(clock: number): boolean {
  return clock >= Date.UTC(1000, 0) && clock < Date.UTC(10_000, 0);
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
  if (weekday === undefined || dayOf(midnight) !== day || !isInCalendar(midnight)) {
    throw new RangeError(`${day} is not a day of the calendar`);
  }
  return { midnight, weekday };
}
