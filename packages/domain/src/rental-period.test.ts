import { describe, expect, it } from 'vitest';
import {
  blockedWindow,
  calendarDaysOf,
  count24HourPeriods,
  openingHoursProblem,
  openingHoursProblemAt,
  rentalPeriodProblem,
  rentalPeriodProblems,
} from './rental-period.ts';
import { instantOf, minuteOf } from './zoned-time.ts';

const losAngeles = 'America/Los_Angeles';
const dubai = 'Asia/Dubai';
const minute = 60_000;
const day = 1440 * minute;

/** `2026-03-08 10:00` in the zone, as an instant. The table of doc 02 is written in this way. */
function at(local: string, timeZone: string): number {
  return instantOf({ day: local.slice(0, 10), minuteOfDay: minuteOf(local.slice(11)) }, timeZone);
}

describe('the days of a period (the worked examples of doc 02)', () => {
  it.each([
    {
      name: 'the clocks go forward in it',
      zone: losAngeles,
      start: '2026-03-07 10:00',
      end: '2026-03-09 10:00',
      hours: 47,
      days: ['2026-03-07', '2026-03-08', '2026-03-09'],
      periods: 2,
    },
    {
      name: 'the clocks go back in it',
      zone: losAngeles,
      start: '2026-10-31 10:00',
      end: '2026-11-02 10:00',
      hours: 49,
      days: ['2026-10-31', '2026-11-01', '2026-11-02'],
      periods: 3,
    },
    {
      name: 'three days in less than 24 hours, because one of them has 23',
      zone: losAngeles,
      start: '2026-03-07 23:30',
      end: '2026-03-09 00:15',
      hours: 23.75,
      days: ['2026-03-07', '2026-03-08', '2026-03-09'],
      periods: 1,
    },
    {
      name: 'Dubai on the same days, where no clock changes',
      zone: dubai,
      start: '2026-10-31 10:00',
      end: '2026-11-02 10:00',
      hours: 48,
      days: ['2026-10-31', '2026-11-01', '2026-11-02'],
      periods: 2,
    },
    {
      name: 'over one midnight',
      zone: losAngeles,
      start: '2026-03-06 17:00',
      end: '2026-03-07 09:00',
      hours: 16,
      days: ['2026-03-06', '2026-03-07'],
      periods: 1,
    },
    {
      name: 'back at midnight',
      zone: losAngeles,
      start: '2026-03-06 09:00',
      end: '2026-03-07 00:00',
      hours: 15,
      days: ['2026-03-06'],
      periods: 1,
    },
    {
      name: 'a minute more than a day',
      zone: dubai,
      start: '2026-03-02 09:00',
      end: '2026-03-03 09:01',
      hours: 24 + 1 / 60,
      days: ['2026-03-02', '2026-03-03'],
      periods: 2,
    },
    {
      name: 'over the end of the year',
      zone: dubai,
      start: '2026-12-31 12:00',
      end: '2027-01-02 12:00',
      hours: 48,
      days: ['2026-12-31', '2027-01-01', '2027-01-02'],
      periods: 2,
    },
    {
      name: 'of no length',
      zone: dubai,
      start: '2026-03-02 09:00',
      end: '2026-03-02 09:00',
      hours: 0,
      days: [],
      periods: 0,
    },
    {
      name: 'that ends two days before it starts',
      zone: dubai,
      start: '2026-03-04 09:00',
      end: '2026-03-02 09:00',
      hours: -48,
      days: [],
      periods: 0,
    },
  ])('$name', ({ zone, start, end, hours, days, periods }) => {
    const period = { start: at(start, zone), end: at(end, zone) };
    expect((period.end - period.start) / (60 * minute)).toBeCloseTo(hours, 9);
    expect(calendarDaysOf(period, zone)).toEqual(days);
    expect(count24HourPeriods(period)).toBe(periods);
  });

  it('are exact to the millisecond', () => {
    const start = at('2026-03-06 00:00', dubai);
    const midnight = at('2026-03-07 00:00', dubai);
    expect(calendarDaysOf({ start, end: midnight }, dubai)).toEqual(['2026-03-06']);
    expect(calendarDaysOf({ start, end: midnight + 1 }, dubai)).toEqual([
      '2026-03-06',
      '2026-03-07',
    ]);
    expect(count24HourPeriods({ start, end: midnight })).toBe(1);
    expect(count24HourPeriods({ start, end: midnight + 1 })).toBe(2);
  });

  it.each([
    [0, Number.NaN],
    [Number.NaN, 0],
    [0, Number.POSITIVE_INFINITY],
    [Number.POSITIVE_INFINITY, 0],
  ])('throw for a period from %d to %d', (start, end) => {
    expect(() => calendarDaysOf({ start, end }, dubai)).toThrow(RangeError);
    expect(() => count24HourPeriods({ start, end })).toThrow(RangeError);
  });

  it('are those of the zone that was asked for', () => {
    const period = {
      start: at('2026-03-06 12:00', losAngeles),
      end: at('2026-03-06 18:00', losAngeles),
    };
    expect(calendarDaysOf(period, losAngeles)).toEqual(['2026-03-06']);
    expect(calendarDaysOf(period, dubai)).toEqual(['2026-03-07']);
  });

  it('are the same as in a slow count, for 300 periods, the same on every run', () => {
    for (const zone of [losAngeles, dubai, 'Africa/Cairo']) {
      // Not made with our own module: the day on a calendar in the zone, as Intl writes it.
      const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: zone });
      for (let index = 0; index < 100; index += 1) {
        const start = Date.parse('2026-01-01T00:00:00.000Z') + index * 5_279 * minute;
        const end = start + (1 + ((index * 1_009) % 9_000)) * minute;
        const days = new Set<string>();
        for (let instant = start; instant < end; instant += 15 * minute) {
          days.add(calendar.format(instant));
        }
        days.add(calendar.format(end - 1));
        let periods = 0;
        for (let instant = start; instant < end; instant += day) {
          periods += 1;
        }
        const label = `${zone} ${new Date(start).toISOString()} ${new Date(end).toISOString()}`;
        expect(calendarDaysOf({ start, end }, zone), label).toEqual([...days]);
        expect(count24HourPeriods({ start, end }), label).toBe(periods);
      }
    }
  });
});

describe('rentalPeriodProblems', () => {
  const { endNotAfterStart, startInPast } = rentalPeriodProblem;
  const now = at('2026-03-06 12:00', dubai);

  it.each([
    ['starts now', 0, 1, []],
    ['started a millisecond ago', -1, 1, [startInPast]],
    ['has no length', 5, 5, [endNotAfterStart]],
    ['ends before it starts', 5, 4, [endNotAfterStart]],
    ['has an end that is no number', 5, Number.NaN, [endNotAfterStart]],
    ['is over and the wrong way round', -4, -5, [endNotAfterStart, startInPast]],
  ])('a period that %s', (_case, start, end, problems) => {
    expect(rentalPeriodProblems({ start: now + start, end: now + end }, now)).toEqual(problems);
  });
});

describe('openingHoursProblemAt', () => {
  const { closedThatDay, outsideOpeningHours } = openingHoursProblem;
  const hours = { opens: minuteOf('08:00'), closes: minuteOf('18:00') };
  const openingMinutes = {
    monday: hours,
    tuesday: hours,
    wednesday: hours,
    thursday: hours,
    friday: { opens: minuteOf('09:00'), closes: minuteOf('12:00') },
    saturday: hours,
    sunday: null,
  };

  it.each([
    ['2026-03-05 07:59', outsideOpeningHours],
    ['2026-03-05 08:00', null],
    ['2026-03-05 18:00', null],
    ['2026-03-05 18:01', outsideOpeningHours],
    // Friday has hours of its own.
    ['2026-03-06 08:00', outsideOpeningHours],
    ['2026-03-06 12:00', null],
    ['2026-03-08 12:00', closedThatDay],
  ])('%s in Los Angeles', (local, problem) => {
    expect(openingHoursProblemAt(at(local, losAngeles), openingMinutes, losAngeles)).toBe(problem);
  });

  it('is exact to the millisecond at both ends', () => {
    const problemAt = (instant: number) => openingHoursProblemAt(instant, openingMinutes, dubai);
    expect(problemAt(at('2026-03-05 08:00', dubai) - 1)).toBe(outsideOpeningHours);
    expect(problemAt(at('2026-03-05 18:00', dubai) + 1)).toBe(outsideOpeningHours);
  });

  it('takes the day and the clock of the zone', () => {
    // Saturday 22:00 in Los Angeles is Sunday 10:00 in Dubai.
    const instant = at('2026-03-07 22:00', losAngeles);
    expect(openingHoursProblemAt(instant, openingMinutes, losAngeles)).toBe(outsideOpeningHours);
    expect(openingHoursProblemAt(instant, openingMinutes, dubai)).toBe(closedThatDay);
  });

  it('goes by the clock on a day on which it changes', () => {
    const sunday = { ...openingMinutes, sunday: hours };
    for (const date of ['2026-03-08', '2026-11-01']) {
      const problemAt = (time: string) =>
        openingHoursProblemAt(at(`${date} ${time}`, losAngeles), sunday, losAngeles);
      expect(['07:59', '08:00', '18:00', '18:01'].map(problemAt)).toEqual([
        outsideOpeningHours,
        null,
        null,
        outsideOpeningHours,
      ]);
    }
  });
});

describe('blockedWindow', () => {
  it('adds the time before and after, as time that passes', () => {
    const period = {
      start: at('2026-03-07 10:00', losAngeles),
      end: at('2026-03-07 18:00', losAngeles),
    };
    expect(blockedWindow(period, { beforeMinutes: 90, afterMinutes: 1440 })).toEqual({
      start: at('2026-03-07 08:30', losAngeles),
      // A day of 24 hours after 18:00, in the night of which an hour is missing.
      end: at('2026-03-08 19:00', losAngeles),
    });
    expect(blockedWindow(period, { beforeMinutes: 0, afterMinutes: 0 })).toEqual(period);
  });

  it.each([Number.NaN, -1, Number.POSITIVE_INFINITY])(
    'refuses a buffer of %d minutes',
    (minutes) => {
      const period = { start: 0, end: 1 };
      expect(() => blockedWindow(period, { beforeMinutes: minutes, afterMinutes: 0 })).toThrow(
        RangeError,
      );
      expect(() => blockedWindow(period, { beforeMinutes: 0, afterMinutes: minutes })).toThrow(
        RangeError,
      );
    },
  );

  it.each([
    [3_600_000, 0],
    [5, 5],
    [Number.NaN, 0],
    [0, Number.NaN],
  ])('refuses a rental from %d to %d', (start, end) => {
    const buffers = { beforeMinutes: 0, afterMinutes: 240 };
    expect(() => blockedWindow({ start, end }, buffers)).toThrow(RangeError);
  });
});
