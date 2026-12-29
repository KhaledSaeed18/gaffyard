import { describe, expect, it } from 'vitest';
import { availabilityFor, stockWindowKind } from './availability.ts';
import { type InspectionDue, inspectionsFor, overdueFrom } from './inspection.ts';
import type { RentalPeriod } from './rental-period.ts';
import { instantOf, minuteOf } from './zoned-time.ts';

const dubai = 'Asia/Dubai';
const noBuffers = { beforeMinutes: 0, afterMinutes: 0 };

/** `2026-03-02 09:00` in Dubai. */
function at(local: string): number {
  return instantOf({ day: local.slice(0, 10), minuteOfDay: minuteOf(local.slice(11)) }, dubai);
}

function inspection(id: string, dueOn: string, assetIds: string[] = []): InspectionDue {
  return { id, quantity: 1, assetIds, dueOn };
}

function ask(
  inspections: readonly InspectionDue[],
  now: number,
  rental: RentalPeriod,
  buffers = noBuffers,
) {
  return inspectionsFor({ inspections, now, timeZone: dubai, rental, buffers });
}

describe('overdueFrom', () => {
  it.each([
    ['2026-03-02', dubai, '2026-03-02T20:00:00.000Z'],
    ['2026-12-31', dubai, '2026-12-31T20:00:00.000Z'],
    ['2028-02-28', 'UTC', '2028-02-29T00:00:00.000Z'],
    // A day of 23 hours and one of 25.
    ['2026-03-08', 'America/Los_Angeles', '2026-03-09T07:00:00.000Z'],
    ['2026-11-01', 'America/Los_Angeles', '2026-11-02T08:00:00.000Z'],
    // The next day begins at 01:00 there.
    ['2026-04-23', 'Africa/Cairo', '2026-04-23T22:00:00.000Z'],
  ])('%s in %s ends at %s', (dueOn, timeZone, instant) => {
    expect(new Date(overdueFrom(dueOn, timeZone)).toISOString()).toBe(instant);
  });

  it('refuses a day that does not exist', () => {
    expect(() => overdueFrom('2026-02-30', dubai)).toThrow(RangeError);
  });
});

describe('inspectionsFor (the worked examples of doc 02)', () => {
  const rental = { start: at('2026-04-10 09:00'), end: at('2026-04-12 17:00') };

  it('takes nothing away for a day in the future, and tells about it', () => {
    const due = inspection('monthly', '2026-03-31');
    const availableOn = (now: number) =>
      availabilityFor({ owned: 5, windows: ask([due], now, rental).overdue }, rental, noBuffers)
        .available;
    expect(ask([due], at('2026-03-01 09:00'), rental)).toEqual({ overdue: [], dueLater: [due] });
    expect(availableOn(at('2026-03-01 09:00'))).toBe(5);
    // The day itself is still good, to its last minute.
    expect(availableOn(at('2026-04-01 00:00') - 1)).toBe(5);
    expect(availableOn(at('2026-04-01 00:00'))).toBe(4);
  });

  it('takes a unit away that is overdue now, from now on', () => {
    const now = at('2026-04-01 09:00');
    const { overdue, dueLater } = ask([inspection('monthly', '2026-03-31', ['a'])], now, rental);
    expect(dueLater).toEqual([]);
    expect(overdue).toEqual([
      {
        id: 'monthly',
        kind: stockWindowKind.inspectionOverdue,
        quantity: 1,
        assetIds: ['a'],
        start: now,
        end: Number.POSITIVE_INFINITY,
      },
    ]);
    const stock = { owned: ['a', 'b'], windows: overdue };
    const availableAt = (start: number) =>
      availabilityFor(stock, { start, end: start + 1 }, noBuffers).available;
    expect(availableAt(now - 1)).toBe(2);
    expect(availableAt(now)).toBe(1);
    expect(availableAt(at('2027-04-01 09:00'))).toBe(1);
  });

  it('warns about what becomes overdue before the rental and its buffers are over', () => {
    const now = at('2026-03-01 09:00');
    const due = [
      inspection('before', '2026-04-01'),
      inspection('during', '2026-04-11'),
      inspection('last day', '2026-04-12'),
    ];
    const warned = (buffers = noBuffers) =>
      ask(due, now, rental, buffers).dueLater.map(({ id }) => id);
    expect(warned()).toEqual(['before', 'during']);
    // Seven hours after 17:00 the day ends, and it is good until then.
    expect(warned({ beforeMinutes: 0, afterMinutes: 420 })).toEqual(['before', 'during']);
    expect(warned({ beforeMinutes: 0, afterMinutes: 421 })).toEqual([
      'before',
      'during',
      'last day',
    ]);
  });

  it('refuses what makes no sense', () => {
    const due = inspection('due', '2026-04-01');
    const now = at('2026-03-01 09:00');
    for (const some of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => ask([], some, rental)).toThrow(RangeError);
    }
    const nowhere = { inspections: [], now, timeZone: 'Mars/Olympus', rental, buffers: noBuffers };
    expect(() => inspectionsFor(nowhere)).toThrow(RangeError);
    expect(() => ask([], now, { start: rental.start, end: Number.NaN })).toThrow(RangeError);
    expect(() => ask([], now, { start: rental.end, end: rental.start })).toThrow(RangeError);
    expect(() => ask([], now, rental, { beforeMinutes: 0, afterMinutes: Number.NaN })).toThrow(
      RangeError,
    );
    for (const wrong of [{ quantity: Number.NaN }, { quantity: 0 }, { assetIds: ['a', 'a'] }]) {
      expect(() => ask([{ ...due, ...wrong }], now, rental)).toThrow(RangeError);
    }
    expect(() => ask([{ ...due, dueOn: '2026-02-30' }], now, rental)).toThrow(RangeError);
  });
});
