import { afterEach, describe, expect, it, vi } from 'vitest';
import { daysFrom, instantOf, isPastMinute, localTimeAt } from './zoned-time.ts';

const losAngeles = 'America/Los_Angeles';
const dubai = 'Asia/Dubai';

const minute = 60_000;
const hour = 60 * minute;
const at = Date.parse;

/** `08:30` as a minute of the day. */
function clock(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? Number.NaN) * 60 + (minutes ?? Number.NaN);
}

function toUtc(day: string, time: string, timeZone: string): string {
  return new Date(instantOf({ day, minuteOfDay: clock(time) }, timeZone)).toISOString();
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
    expect(localTimeAt(at(instant), timeZone)).toEqual({ day, weekday, minuteOfDay: clock(time) });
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

  it('throws for a zone that does not exist and for an instant that is no number', () => {
    expect(() => localTimeAt(0, 'Asia/Atlantis')).toThrow(RangeError);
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
  ])('%s %s in %s', (day, time, timeZone, expected) => {
    expect(toUtc(day, time, timeZone)).toBe(expected);
  });

  it('moves a time that does not exist forward by the length of the gap', () => {
    const instant = instantOf({ day: '2026-03-08', minuteOfDay: clock('02:30') }, losAngeles);
    expect(new Date(instant).toISOString()).toBe('2026-03-08T10:30:00.000Z');
    expect(localTimeAt(instant, losAngeles)).toMatchObject({
      day: '2026-03-08',
      minuteOfDay: clock('03:30'),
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

  it.each(['2026-02-30', '2026-13-01', '2026-3-8', '08/03/2026', ''])(
    'rejects the day %j',
    (day) => {
      expect(() => instantOf({ day, minuteOfDay: 0 }, dubai)).toThrow(RangeError);
    },
  );

  it.each([-1, 1440, 0.5, Number.NaN])('rejects the minute %d', (minuteOfDay) => {
    expect(() => instantOf({ day: '2026-03-08', minuteOfDay }, dubai)).toThrow(RangeError);
  });
});

describe('isPastMinute', () => {
  it.each([
    ['2026-03-06T17:59:59.999Z', false],
    ['2026-03-06T18:00:00.000Z', false],
    ['2026-03-06T18:00:00.001Z', true],
    ['2026-03-06T18:01:00.000Z', true],
  ])('%s is past 10:00 in Los Angeles: %s', (instant, expected) => {
    expect(isPastMinute(at(instant), clock('10:00'), losAngeles)).toBe(expected);
  });

  it('goes by the clock and not by the hours since midnight when clocks change', () => {
    expect(isPastMinute(at('2026-03-08T17:00:00.000Z'), clock('10:00'), losAngeles)).toBe(false);
    expect(isPastMinute(at('2026-11-01T18:00:00.000Z'), clock('10:00'), losAngeles)).toBe(false);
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
