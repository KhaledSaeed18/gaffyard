import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  daysFrom,
  daysReached,
  instantOf,
  isPastMinute,
  localTimeAt,
  minuteOf,
} from './zoned-time.ts';

const losAngeles = 'America/Los_Angeles';
const dubai = 'Asia/Dubai';

const minute = 60_000;
const hour = 60 * minute;
const at = Date.parse;

function toUtc(day: string, time: string, timeZone: string): string {
  return new Date(instantOf({ day, minuteOfDay: minuteOf(time) }, timeZone)).toISOString();
}

describe('localTimeAt', () => {
  it.each([
    // The same moment for a house in Los Angeles and one in Dubai: another day.
    ['2026-03-06T20:00:00.000Z', losAngeles, '2026-03-06', 'friday', '12:00'],
    ['2026-03-06T20:00:00.000Z', dubai, '2026-03-07', 'saturday', '00:00'],
    // Clocks go forward in Los Angeles.
    ['2026-03-08T09:59:59.999Z', losAngeles, '2026-03-08', 'sunday', '01:59'],
    ['2026-03-08T10:00:00.000Z', losAngeles, '2026-03-08', 'sunday', '03:00'],
    // Clocks go back: 01:30 is there twice.
    ['2026-11-01T08:30:00.000Z', losAngeles, '2026-11-01', 'sunday', '01:30'],
    ['2026-11-01T09:30:00.000Z', losAngeles, '2026-11-01', 'sunday', '01:30'],
    // The end of the year.
    ['2026-12-31T19:59:00.000Z', dubai, '2026-12-31', 'thursday', '23:59'],
    ['2026-12-31T20:00:00.000Z', dubai, '2027-01-01', 'friday', '00:00'],
    // A leap day, a zone that is no whole hour from UTC, and a time before 1970.
    ['2028-02-29T12:00:00.000Z', 'Asia/Kathmandu', '2028-02-29', 'tuesday', '17:45'],
    ['1969-12-31T23:59:00.001Z', 'UTC', '1969-12-31', 'wednesday', '23:59'],
  ])('%s in %s', (instant, timeZone, day, weekday, time) => {
    expect(localTimeAt(at(instant), timeZone)).toEqual({
      day,
      weekday,
      minuteOfDay: minuteOf(time),
    });
  });

  it('agrees with the offsets of Los Angeles by hand, for each hour of 2026', () => {
    const newYear = at('2026-01-01T00:00:00.000Z');
    const names = ['thursday', 'friday', 'saturday', 'sunday', 'monday', 'tuesday', 'wednesday'];
    for (let index = 0; index < 365 * 24; index += 1) {
      const instant = newYear + (index + 8) * hour;
      const isSummer =
        instant >= at('2026-03-08T10:00:00.000Z') && instant < at('2026-11-01T09:00:00.000Z');
      const hoursShown = index + (isSummer ? 1 : 0);
      expect(localTimeAt(instant, losAngeles)).toEqual({
        day: new Date(newYear + hoursShown * hour).toISOString().slice(0, 10),
        weekday: names[Math.floor(hoursShown / 24) % 7],
        minuteOfDay: (hoursShown % 24) * 60,
      });
    }
  });

  it.each([undefined, null, '', 'Asia/Atlantis', 4])('throws for the zone %j', (timeZone) => {
    // As code without types can call it. Without a zone, `Intl` would take that of the machine.
    expect(() => Reflect.apply(localTimeAt, null, [0, timeZone])).toThrow(RangeError);
  });

  it('knows the years 1000 to 9999 of the clock', () => {
    const first = at('1000-01-01T00:00:00.000Z');
    const last = at('9999-12-31T23:59:59.999Z');
    expect(localTimeAt(first, 'UTC').day).toBe('1000-01-01');
    expect(localTimeAt(last, 'UTC').day).toBe('9999-12-31');
    // In Dubai the year is four hours ahead.
    expect(localTimeAt(first - 1, dubai).day).toBe('1000-01-01');
    for (const [instant, timeZone] of [
      [first - 1, 'UTC'],
      [last + 1, 'UTC'],
      [last, dubai],
      // The years 26 and 1875 BC, whose numbers look like others.
      [at('0026-03-02T00:00:00.000Z'), dubai],
      [at('-001874-03-02T00:00:00.000Z'), dubai],
    ] as const) {
      expect(() => localTimeAt(instant, timeZone)).toThrow(RangeError);
      expect(() => isPastMinute(instant, 0, timeZone)).toThrow(RangeError);
    }
  });

  it('throws for an instant that is no number', () => {
    expect(() => localTimeAt(Number.NaN, dubai)).toThrow(RangeError);
  });
});

describe('instantOf', () => {
  it.each([
    ['2026-01-15', '10:00', losAngeles, '2026-01-15T18:00:00.000Z'],
    ['2026-07-15', '10:00', losAngeles, '2026-07-15T17:00:00.000Z'],
    ['2026-07-15', '10:00', dubai, '2026-07-15T06:00:00.000Z'],
    ['2026-12-31', '23:59', dubai, '2026-12-31T19:59:00.000Z'],
    // Clocks go forward: the last minute before the gap and the first one after it.
    ['2026-03-08', '01:59', losAngeles, '2026-03-08T09:59:00.000Z'],
    ['2026-03-08', '03:00', losAngeles, '2026-03-08T10:00:00.000Z'],
    // Clocks go back: the first minute that is there once again.
    ['2026-11-01', '02:00', losAngeles, '2026-11-01T10:00:00.000Z'],
    // Far from UTC, where the change is most of a day before the same time in UTC: 02:30 is there twice.
    ['2026-04-05', '02:30', 'Pacific/Auckland', '2026-04-04T13:30:00.000Z'],
    // The first and the last day that there are.
    ['1000-01-01', '00:00', 'UTC', '1000-01-01T00:00:00.000Z'],
    ['9999-12-31', '23:59', 'UTC', '9999-12-31T23:59:00.000Z'],
  ])('%s %s in %s', (day, time, timeZone, expected) => {
    expect(toUtc(day, time, timeZone)).toBe(expected);
  });

  it('moves a time that does not exist forward by the length of the gap', () => {
    const instant = instantOf({ day: '2026-03-08', minuteOfDay: minuteOf('02:30') }, losAngeles);
    expect(new Date(instant).toISOString()).toBe('2026-03-08T10:30:00.000Z');
    expect(localTimeAt(instant, losAngeles)).toMatchObject({
      day: '2026-03-08',
      minuteOfDay: minuteOf('03:30'),
    });
    // Half an hour is missing here, not a whole one.
    expect(toUtc('2026-10-04', '02:15', 'Australia/Lord_Howe')).toBe(
      toUtc('2026-10-04', '02:45', 'Australia/Lord_Howe'),
    );
  });

  it('takes the first of two', () => {
    expect(toUtc('2026-11-01', '01:30', losAngeles)).toBe('2026-11-01T08:30:00.000Z');
    expect(toUtc('2026-11-01', '01:00', losAngeles)).toBe('2026-11-01T08:00:00.000Z');
    expect(toUtc('2026-11-01', '01:59', losAngeles)).toBe('2026-11-01T08:59:00.000Z');
  });

  it.each([
    ['skipped', 'Africa/Cairo', '2026-04-24'],
    ['there twice', 'America/Havana', '2026-11-01'],
    ['part of a day that never was', 'Pacific/Apia', '2011-12-30'],
  ])('makes 00:00 the first moment of a day where it is %s (%s)', (_case, timeZone, day) => {
    const start = instantOf({ day, minuteOfDay: 0 }, timeZone);
    expect(localTimeAt(start, timeZone).day >= day).toBe(true);
    expect(localTimeAt(start - 1, timeZone).day < day).toBe(true);
  });

  it.each([
    // How many of the instants show a time that was there before: the hour that is there twice.
    [losAngeles, 4],
    [dubai, 0],
    ['Africa/Cairo', 4],
    // Half an hour is there twice, on 5 April.
    ['Australia/Lord_Howe', 2],
    ['Asia/Kathmandu', 0],
    ['Pacific/Auckland', 4],
    ['Pacific/Chatham', 4],
  ])('gives back each instant from its local time in %s', (timeZone, shownBefore) => {
    // A quarter of an hour apart, over two days around each change of 2026 in these zones.
    const changes = [
      '2026-03-08',
      '2026-04-04',
      '2026-04-23',
      '2026-10-03',
      '2026-10-29',
      '2026-11-01',
    ];
    const nearChanges = changes.flatMap((day) =>
      Array.from({ length: 192 }, (_, index) => at(day) + (index - 48) * 15 * minute),
    );
    // And 2,000 over 30 years, the same on every run.
    const spread = Array.from(
      { length: 2_000 },
      (_, index) => at('2010-01-01') + index * 7_919 * minute,
    );
    const earlier: number[] = [];
    for (const instant of [...nearChanges, ...spread]) {
      const local = localTimeAt(instant, timeZone);
      const first = instantOf(local, timeZone);
      if (first !== instant) {
        expect(first).toBeLessThan(instant);
        expect(localTimeAt(first, timeZone)).toEqual(local);
        earlier.push(instant);
      }
    }
    expect(earlier.map((instant) => new Date(instant).toISOString())).toHaveLength(shownBefore);
  });

  it.each([
    '2026-02-30',
    '2026-13-01',
    '2026-3-8',
    '08/03/2026',
    '',
    '0999-12-31',
    '0026-03-02',
    '+010000-01-01',
  ])('rejects the day %j', (day) => {
    expect(() => instantOf({ day, minuteOfDay: 0 }, dubai)).toThrow(RangeError);
  });

  it.each([-1, 1440, 0.5, Number.NaN])('rejects the minute %d', (minuteOfDay) => {
    expect(() => instantOf({ day: '2026-03-08', minuteOfDay }, dubai)).toThrow(RangeError);
  });
});

describe('minuteOf', () => {
  it.each([
    ['00:00', 0],
    ['08:30', 510],
    ['23:59', 1439],
  ])('reads %s', (time, minuteOfDay) => {
    expect(minuteOf(time)).toBe(minuteOfDay);
  });

  it.each(['24:00', '08:60', '8:30', '08:30:00', '٠٨:٣٠', ''])('rejects %j', (time) => {
    expect(() => minuteOf(time)).toThrow(RangeError);
  });
});

describe('isPastMinute', () => {
  it.each([
    ['2026-03-06T17:59:59.999Z', false],
    ['2026-03-06T18:00:00.000Z', false],
    ['2026-03-06T18:00:00.001Z', true],
    ['2026-03-06T18:01:00.000Z', true],
  ])('%s is past 10:00 in Los Angeles: %s', (instant, expected) => {
    expect(isPastMinute(at(instant), minuteOf('10:00'), losAngeles)).toBe(expected);
  });

  it('goes by the clock and not by the hours since midnight when clocks change', () => {
    expect(isPastMinute(at('2026-03-08T17:00:00.000Z'), minuteOf('10:00'), losAngeles)).toBe(false);
    expect(isPastMinute(at('2026-11-01T18:00:00.000Z'), minuteOf('10:00'), losAngeles)).toBe(false);
  });
});

describe('daysFrom', () => {
  it('lists the days with both ends', () => {
    expect(daysFrom('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(daysFrom('2028-02-28', '2028-03-01')).toHaveLength(3);
    expect(daysFrom('2026-03-08', '2026-03-08')).toEqual(['2026-03-08']);
    expect(daysFrom('2026-03-09', '2026-03-08')).toEqual([]);
  });
});

/**
 * Counts how often the clock of a zone is read, and stops an operation that goes on past the limit. A spy
 * alone would keep millions of calls, and the process would run out of memory before any assertion.
 */
function readsOf(limit: number, operation: () => void): number {
  const { formatToParts } = Intl.DateTimeFormat.prototype;
  let reads = 0;
  const spy = vi
    .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
    .mockImplementation(function read(this: Intl.DateTimeFormat, instant) {
      reads += 1;
      if (reads > limit) {
        throw new Error(`The clock was read more than ${limit} times`);
      }
      return formatToParts.call(this, instant);
    });
  try {
    operation();
  } finally {
    spy.mockRestore();
  }
  return reads;
}

describe('daysReached', () => {
  const pickup = { day: '2026-03-07', minuteOfDay: minuteOf('02:30') };

  it.each([
    ['is before the first one', '2026-03-01T00:00:00.000Z', 1],
    ['is on the first one', '2026-03-07T23:00:00.000Z', 1],
    // 02:30 is missing on 8 March, so that day is reached at 03:30.
    ['is at the time of the second', '2026-03-08T10:30:00.000Z', 1],
    ['is just after it', '2026-03-08T10:30:00.001Z', 2],
    ['is at the time of the third', '2026-03-09T09:30:00.000Z', 2],
    ['is just after that', '2026-03-09T09:30:00.001Z', 3],
  ])('counts the days when the end %s', (_name, end, days) => {
    expect(daysReached(pickup, at(end), losAngeles)).toBe(days);
  });

  it('counts a day when the date jumps ahead by a whole one', () => {
    // Apia had no 30 December 2011. Its 10:00 is that of the 31st, so both are reached at once.
    const first = { day: '2011-12-28', minuteOfDay: minuteOf('10:00') };
    const tenOnThe31st = instantOf({ ...first, day: '2011-12-31' }, 'Pacific/Apia');
    expect(daysReached(first, tenOnThe31st, 'Pacific/Apia')).toBe(2);
    expect(daysReached(first, tenOnThe31st + 1, 'Pacific/Apia')).toBe(4);
  });

  it('counts no day that is not reached when the date goes back by a whole one', () => {
    // Alaska had 18 October 1867 twice, so 10:00 on the 20th is five days after 10:00 on the 16th.
    const juneau = 'America/Juneau';
    const first = { day: '1867-10-16', minuteOfDay: minuteOf('10:00') };
    const tenOnThe20th = instantOf({ ...first, day: '1867-10-20' }, juneau);
    expect(tenOnThe20th - instantOf(first, juneau)).toBe(5 * 24 * hour);
    expect(daysReached(first, tenOnThe20th, juneau)).toBe(4);
    expect(daysReached(first, tenOnThe20th + 1, juneau)).toBe(5);
  });

  it('reads the clock a few times only, for a period of 8,000 years too', () => {
    const first = { day: '1999-12-31', minuteOfDay: minuteOf('10:00') };
    const reads = readsOf(30, () => {
      // 20 times 400 years, each of 146,097 days, and the last day.
      const days = daysReached(first, at('9999-12-31T23:59:59.999Z'), 'UTC');
      expect(days).toBe(20 * 146_097 + 1);
    });
    expect(reads).toBeGreaterThan(0);
  });

  it('refuses an end outside the years of this module, and a time that is none', () => {
    expect(() => daysReached(pickup, at('9999-12-31T23:59:59.999Z') + 1, 'UTC')).toThrow('years');
    expect(() => daysReached(pickup, Number.NaN, 'UTC')).toThrow(RangeError);
    const noTime = { ...pickup, minuteOfDay: 1440 };
    expect(() => daysReached(noTime, at('2026-03-08T00:00:00.000Z'), 'UTC')).toThrow('minute');
  });
});

describe('the formatter of a zone', () => {
  it('is made once, however often the zone is asked about', () => {
    const made = vi.spyOn(Intl, 'DateTimeFormat');
    const zones = ['Asia/Tokyo', 'Europe/Lisbon'];
    const times = [1, 2, 3].map(() =>
      zones.map((zone) => localTimeAt(at('2026-03-06T20:00:00.000Z'), zone).minuteOfDay),
    );
    const asked = made.mock.calls.map(([, options]) => options?.timeZone);
    made.mockRestore();
    expect(asked).toEqual(zones);
    expect(times).toEqual([1, 2, 3].map(() => [5 * 60, 20 * 60]));
  });
});

describe('on a machine in another zone', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['America/Los_Angeles', 480],
    ['Asia/Dubai', -240],
    ['Pacific/Kiritimati', -840],
  ])('gives the same in %s', (machineZone, machineOffset) => {
    vi.stubEnv('TZ', machineZone);
    // The machine really is there, or this test would prove nothing.
    expect(new Date(at('2026-01-15T12:00:00.000Z')).getTimezoneOffset()).toBe(machineOffset);
    expect(localTimeAt(at('2026-03-06T20:00:00.000Z'), dubai)).toEqual({
      day: '2026-03-07',
      weekday: 'saturday',
      minuteOfDay: 0,
    });
    expect(toUtc('2026-03-08', '02:30', losAngeles)).toBe('2026-03-08T10:30:00.000Z');
    expect(daysFrom('2026-10-31', '2026-11-02')).toHaveLength(3);
  });
});
