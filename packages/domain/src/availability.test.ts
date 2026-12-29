import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  availabilityFor,
  type Reservation,
  reservedWindows,
  type StockWindow,
  stockSteps,
  stockWindowKind,
} from './availability.ts';
import type { Buffers, RentalPeriod } from './rental-period.ts';
import { instantOf, minuteOf } from './zoned-time.ts';

const kind = stockWindowKind;
const hour = 3_600_000;
const noBuffers = { beforeMinutes: 0, afterMinutes: 0 };
const fourHoursAfter = { beforeMinutes: 0, afterMinutes: 240 };

/** Days of the week of Monday, 2 March 2026, as doc 02 writes them. */
const days = { Mon: '02', Tue: '03', Wed: '04', Thu: '05', Fri: '06', Sat: '07', Sun: '08' };

/** `Mon 09:00` in the zone. */
function at(local: string, timeZone = 'Asia/Dubai'): number {
  const date = Object.entries(days).find(([day]) => local.startsWith(day))?.[1];
  return instantOf({ day: `2026-03-${date}`, minuteOfDay: minuteOf(local.slice(4)) }, timeZone);
}

function from(start: string, end: string, timeZone?: string): RentalPeriod {
  return { start: at(start, timeZone), end: at(end, timeZone) };
}

/** One unit, unless `more` says otherwise. */
function windowOf(
  id: string,
  windowKind: StockWindow['kind'],
  period: RentalPeriod,
  more: Partial<StockWindow> = {},
): StockWindow {
  return { id, kind: windowKind, quantity: 1, assetIds: [], ...period, ...more };
}

function order(id: string, period: RentalPeriod, more: Partial<StockWindow> = {}): StockWindow {
  return windowOf(id, kind.order, period, more);
}

/** A confirmed order for one unit, before its buffers. */
function reservation(id: string, rental: RentalPeriod) {
  return { id, kind: kind.order, quantity: 1, assetIds: [], rental } satisfies Reservation;
}

/** The answer with the ids of the causes, which is all that the examples look at. */
function answerFor(
  owned: number,
  windows: readonly StockWindow[],
  rental: RentalPeriod,
  buffers: Buffers = noBuffers,
) {
  const { available, lowest } = availabilityFor({ owned, windows }, rental, buffers);
  return {
    available,
    lowest: lowest.map(({ start, end, causes }) => ({
      start,
      end,
      causes: causes.map((c) => c.id),
    })),
  };
}

const week = from('Mon 09:00', 'Fri 17:00');

describe('availabilityFor (the worked examples of doc 02)', () => {
  it('has one of two units free all week, when one booking is on Monday and one on Friday', () => {
    const monday = from('Mon 09:00', 'Mon 17:00');
    const friday = from('Fri 09:00', 'Fri 17:00');
    expect(answerFor(2, [order('monday', monday), order('friday', friday)], week)).toEqual({
      available: 1,
      lowest: [
        { ...monday, causes: ['monday'] },
        { ...friday, causes: ['friday'] },
      ],
    });
  });

  it('gives a unit to the next booking at the instant at which the last one ends', () => {
    const last = order('last', from('Mon 09:00', 'Wed 10:00'));
    expect(answerFor(1, [last], from('Wed 10:00', 'Fri 17:00')).available).toBe(1);
    expect(answerFor(1, [last], from('Wed 09:59', 'Fri 17:00')).available).toBe(0);
    expect(answerFor(1, [last], from('Sun 09:00', 'Sun 17:00')).available).toBe(1);
  });

  it('never dips between two bookings that touch', () => {
    const windows = [
      order('first', from('Mon 09:00', 'Wed 10:00')),
      order('second', from('Wed 10:00', 'Fri 17:00')),
    ];
    expect(answerFor(2, windows, week)).toEqual({
      available: 1,
      lowest: [
        { ...from('Mon 09:00', 'Wed 10:00'), causes: ['first'] },
        { ...from('Wed 10:00', 'Fri 17:00'), causes: ['second'] },
      ],
    });
  });

  it('keeps a unit for the buffer after a booking', () => {
    const windows = reservedWindows(
      [reservation('last', from('Mon 09:00', 'Wed 10:00'))],
      fourHoursAfter,
      0,
    );
    expect(answerFor(1, windows, from('Wed 10:00', 'Fri 17:00'))).toEqual({
      available: 0,
      lowest: [{ ...from('Wed 10:00', 'Wed 14:00'), causes: ['last'] }],
    });
    expect(answerFor(1, windows, from('Wed 14:00', 'Fri 17:00')).available).toBe(1);
  });

  it('needs room for the buffer of the new booking too', () => {
    const next = order('next', from('Wed 12:00', 'Fri 17:00'));
    const rental = from('Mon 09:00', 'Wed 10:00');
    expect(answerFor(1, [next], rental).available).toBe(1);
    expect(answerFor(1, [next], rental, fourHoursAfter)).toEqual({
      available: 0,
      lowest: [{ ...from('Wed 12:00', 'Wed 14:00'), causes: ['next'] }],
    });
  });

  it('counts units of a transfer from their receipt on', () => {
    const arriving = windowOf(
      'arriving',
      kind.transferIn,
      { start: at('Wed 12:00'), end: Number.POSITIVE_INFINITY },
      { quantity: 2 },
    );
    expect(answerFor(0, [arriving], week)).toEqual({
      available: 0,
      lowest: [{ ...from('Mon 09:00', 'Wed 12:00'), causes: [] }],
    });
    expect(answerFor(0, [arriving], from('Wed 12:00', 'Fri 17:00')).available).toBe(2);
  });

  it.each([
    ['a transfer that leaves', kind.transferOut],
    ['a quarantine that starts', kind.quarantine],
    ['a repair that starts', kind.repair],
    ['an inspection that is overdue', kind.inspectionOverdue],
    ['a fixed kit that is put together', kind.inFixedKit],
  ])('loses the unit of %s in the period, until further notice', (_case, windowKind) => {
    const leaving = windowOf('leaving', windowKind, {
      start: at('Wed 12:00'),
      end: Number.POSITIVE_INFINITY,
    });
    expect(answerFor(2, [leaving], week)).toEqual({
      available: 1,
      lowest: [{ ...from('Wed 12:00', 'Fri 17:00'), causes: ['leaving'] }],
    });
  });

  it('counts a sub-rental for as long as it is here', () => {
    const start = from('Mon 09:00', 'Tue 17:00');
    const subRental = windowOf('supplier', kind.subRental, start);
    // It covers the booking, and the own unit is free all week.
    expect(answerFor(1, [order('booked', start), subRental], week).available).toBe(1);
    // Alone it does not last for the week.
    expect(answerFor(0, [subRental], week)).toEqual({
      available: 0,
      lowest: [{ ...from('Tue 17:00', 'Fri 17:00'), causes: [] }],
    });
  });

  it('covers a booking with a sub-rental that lasts as long as its buffers', () => {
    const rental = from('Tue 09:00', 'Wed 17:00');
    const buffers = { beforeMinutes: 60, afterMinutes: 240 };
    const [covered] = reservedWindows([reservation('covered', rental)], buffers, 0);
    const windows = [order('own', week), covered].filter((window) => window !== undefined);
    const withSubRental = (period: RentalPeriod) =>
      answerFor(1, [...windows, windowOf('supplier', kind.subRental, period)], week).available;
    // For the rental alone, both buffers are short of a unit: a caller must not pass it like that.
    expect(withSubRental(rental)).toBe(-1);
    expect(withSubRental(from('Tue 08:00', 'Wed 21:00'))).toBe(0);
  });

  it('has one of two units when the other is in quarantine all the time', () => {
    expect(answerFor(2, [windowOf('dropped', kind.quarantine, week)], week).available).toBe(1);
  });

  it('is one part when only what comes changes, and the causes stay', () => {
    const windows = [
      order('booked', week),
      windowOf('first supplier', kind.subRental, from('Mon 09:00', 'Wed 09:00')),
      windowOf('second supplier', kind.subRental, from('Wed 09:00', 'Fri 17:00')),
    ];
    expect(answerFor(0, windows, week)).toEqual({
      available: 0,
      lowest: [{ ...week, causes: ['booked'] }],
    });
    // Two parts with a better time between them stay two.
    const better = windowOf('better', kind.subRental, from('Tue 09:00', 'Wed 09:00'));
    expect(answerFor(1, [order('booked', week), better], week).lowest).toHaveLength(2);
  });

  it('says how many units one rental can keep all the time', () => {
    const throughout = (owned: number, windows: readonly StockWindow[]) =>
      availabilityFor({ owned, windows }, week, noBuffers);
    const open = { end: Number.POSITIVE_INFINITY };
    // One unit comes on Wednesday and another leaves on Thursday.
    const swap = [
      windowOf('comes', kind.transferIn, { start: at('Wed 09:00'), ...open }),
      windowOf('goes', kind.transferOut, { start: at('Thu 09:00'), ...open }),
    ];
    expect(throughout(1, swap)).toMatchObject({
      available: 1,
      freeThroughout: 0,
      freeAssets: null,
    });
    expect(throughout(0, swap)).toMatchObject({ available: 0, freeThroughout: 0 });
    // Units of a supplier need no name, but have to be here all the time.
    const supplier = windowOf('supplier', kind.subRental, week, { quantity: 2 });
    expect(throughout(0, [supplier])).toMatchObject({
      available: 2,
      freeThroughout: 2,
      freeAssets: null,
    });
    expect(assetsFor([], [supplier], week)).toMatchObject({
      available: 2,
      freeThroughout: 2,
      freeAssets: [],
    });
    const late = { ...supplier, start: week.start + 1 };
    expect(throughout(1, [late])).toMatchObject({ available: 1, freeThroughout: 1 });
    const early = { ...supplier, end: week.end - 1 };
    expect(throughout(1, [early])).toMatchObject({ available: 1, freeThroughout: 1 });
    // Two bookings one after the other can share a unit, and two at once cannot.
    const monday = order('monday', from('Mon 09:00', 'Tue 09:00'));
    const tuesday = order('tuesday', from('Tue 09:00', 'Wed 09:00'));
    expect(throughout(2, [monday, tuesday]).freeThroughout).toBe(1);
    expect(throughout(2, [monday, { ...tuesday, start: monday.start }]).freeThroughout).toBe(0);
  });

  it('has nothing without stock, and no booking to blame', () => {
    expect(answerFor(0, [], week)).toEqual({ available: 0, lowest: [{ ...week, causes: [] }] });
  });

  it('looks at the hours of a day', () => {
    const afternoon = order('afternoon', from('Mon 13:00', 'Mon 17:00'));
    expect(answerFor(1, [afternoon], from('Mon 09:00', 'Mon 12:00')).available).toBe(1);
    expect(answerFor(1, [afternoon], from('Mon 09:00', 'Mon 14:00'))).toEqual({
      available: 0,
      lowest: [{ ...from('Mon 13:00', 'Mon 14:00'), causes: ['afternoon'] }],
    });
  });

  it('counts a buffer in hours that pass when the clocks change', () => {
    const losAngeles = 'America/Los_Angeles';
    const windows = reservedWindows(
      [reservation('saturday', from('Sat 10:00', 'Sat 18:00', losAngeles))],
      { beforeMinutes: 0, afterMinutes: 1440 },
      0,
    );
    const sunday = (start: string) => from(start, 'Sun 23:00', losAngeles);
    expect(answerFor(1, windows, sunday('Sun 18:59')).available).toBe(0);
    expect(answerFor(1, windows, sunday('Sun 19:00')).available).toBe(1);
  });

  it('is below zero when more is promised than there is', () => {
    const windows = [order('first', week), order('second', week, { quantity: 2 })];
    expect(answerFor(1, windows, week)).toEqual({
      available: -2,
      lowest: [{ ...week, causes: ['first', 'second'] }],
    });
  });

  it('ignores a window of no length', () => {
    const nothing = order('nothing', from('Wed 10:00', 'Wed 10:00'));
    expect(answerFor(1, [nothing], week)).toEqual({
      available: 1,
      lowest: [{ ...week, causes: [] }],
    });
    const visit = { ...nothing, kind: kind.subRental, assetIds: ['theirs'] };
    expect(assetsFor([], [visit], week)).toMatchObject({ available: 0, freeAssets: [] });
  });

  it.each<[string, Partial<StockWindow>]>([
    ['a start that is no number', { start: Number.NaN }],
    ['an end that is no number', { end: Number.NaN }],
    ['an end before its start', { end: at('Mon 09:00') - 1 }],
    ['a quantity that is no number', { quantity: Number.NaN }],
    ['a quantity below zero', { quantity: -1 }],
    ['no quantity', { quantity: 0 }],
    ['half a unit', { quantity: 1.5 }],
    ['more names than units', { assetIds: ['a', 'b'] }],
    ['a name that is there twice', { quantity: 2, assetIds: ['a', 'a'] }],
    ['a transfer that ends', { kind: kind.transferOut }],
    ['a transfer that ends', { kind: kind.transferIn }],
    ['an asset handed over twice', { assetIds: ['a'], handedOver: ['a', 'a'] }],
    ['an asset handed over that it does not claim', { assetIds: ['a'], handedOver: ['b'] }],
    [
      'an asset handed over without a claim',
      { kind: kind.repair, assetIds: ['a'], handedOver: ['a'] },
    ],
  ])('refuses a window with %s', (_case, wrong) => {
    expect(() => answerFor(5, [order('wrong', week, wrong)], week)).toThrow(RangeError);
    expect(() => assetsFor([], [order('wrong', week, wrong)], week)).toThrow(RangeError);
  });

  it.each([Number.NaN, -1, 1.5])('refuses a stock of %d units', (owned) => {
    expect(() => answerFor(owned, [], week)).toThrow(RangeError);
  });

  it.each([
    ['no length', from('Mon 09:00', 'Mon 09:00')],
    ['an end before its start', from('Tue 09:00', 'Mon 09:00')],
    ['an end that is no number', { start: 0, end: Number.NaN }],
  ])('refuses a period with %s', (_case, period) => {
    expect(() => answerFor(1, [], period, fourHoursAfter)).toThrow(RangeError);
    expect(() => stockSteps({ owned: 1, windows: [] }, period)).toThrow(RangeError);
  });
});

describe('reservedWindows', () => {
  const rental = from('Thu 09:00', 'Fri 17:00');
  const hold = {
    ...reservation('hold', rental),
    kind: kind.quoteHold,
    expiresAt: at('Wed 12:00'),
  } satisfies Reservation;
  const added = {
    ...reservation('added', rental),
    kind: kind.pendingLines,
    expiresAt: at('Tue 12:00'),
  } satisfies Reservation;

  it('counts a hold for the whole rental until it expires, and then no more', () => {
    const idsAt = (now: number) =>
      reservedWindows([reservation('order', rental), hold, added], noBuffers, now).map(
        ({ id }) => id,
      );
    expect(idsAt(at('Mon 12:00'))).toEqual(['order', 'hold', 'added']);
    expect(idsAt(at('Wed 12:00') - 1)).toEqual(['order', 'hold']);
    expect(idsAt(at('Wed 12:00'))).toEqual(['order']);

    const availableAt = (now: number) =>
      answerFor(1, reservedWindows([hold], noBuffers, now), rental).available;
    expect(availableAt(at('Wed 12:00') - 1)).toBe(0);
    expect(availableAt(at('Wed 12:00'))).toBe(1);
  });

  it('counts a hold whose rental has begun', () => {
    const begun: Reservation = { ...hold, rental: { start: 10, end: 100 }, expiresAt: 50 };
    expect(reservedWindows([begun], noBuffers, 20)).toHaveLength(1);
    expect(reservedWindows([begun], noBuffers, 50)).toEqual([]);
  });

  it('adds the buffers and keeps the rest', () => {
    const buffers = { beforeMinutes: 60, afterMinutes: 120 };
    const now = at('Mon 09:00');
    expect(reservedWindows([{ ...hold, quantity: 3, assetIds: ['a'] }], buffers, now)).toEqual([
      {
        id: 'hold',
        kind: 'quote_hold',
        quantity: 3,
        assetIds: ['a'],
        handedOver: [],
        isServed: false,
        ...from('Thu 08:00', 'Fri 19:00'),
      },
    ]);
  });

  it('says whether anybody still waits for the units', () => {
    const isServedAt = (now: number, real: { wentOutAt?: number; cameBackAt?: number } = {}) =>
      reservedWindows([{ ...reservation('order', rental), ...real }], fourHoursAfter, now)[0]
        ?.isServed;
    expect(isServedAt(at('Mon 09:00'))).toBe(false);
    // Late to fetch them, and still waiting.
    expect(isServedAt(at('Fri 17:00') - 1)).toBe(false);
    expect(isServedAt(at('Fri 17:00'))).toBe(true);
    const wentOutAt = at('Mon 08:00');
    expect(isServedAt(at('Mon 09:00'), { wentOutAt })).toBe(true);
    // It is back before its time, and nobody waits for another one.
    expect(isServedAt(at('Mon 09:00'), { wentOutAt, cameBackAt: wentOutAt })).toBe(true);
  });

  it('refuses an expiry or a buffer that is no number', () => {
    const buffers = { beforeMinutes: 0, afterMinutes: Number.NaN };
    expect(() => reservedWindows([hold], buffers, 0)).toThrow(RangeError);
    expect(() => reservedWindows([{ ...hold, expiresAt: Number.NaN }], noBuffers, 0)).toThrow(
      RangeError,
    );
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])('refuses %d as now', (now) => {
    expect(() => reservedWindows([reservation('order', rental)], noBuffers, now)).toThrow(
      RangeError,
    );
  });

  it.each([
    ['ends before its start', { start: hour, end: 0 }],
    ['has an end that is no number', { start: 0, end: Number.NaN }],
  ])('refuses a rental that %s, which its buffer would hide', (_case, wrong) => {
    expect(() => reservedWindows([reservation('order', wrong)], fourHoursAfter, 0)).toThrow(
      RangeError,
    );
  });

  it('takes no reservation for a window, and no hold without an expiry', () => {
    expectTypeOf<Reservation>().not.toExtend<StockWindow>();
    const base = { id: 'x', quantity: 1, assetIds: [], rental };
    expectTypeOf({ ...base, kind: kind.order }).toExtend<Reservation>();
    expectTypeOf({ ...base, kind: kind.quoteHold }).not.toExtend<Reservation>();
    expectTypeOf({ ...base, kind: kind.pendingLines }).not.toExtend<Reservation>();
    expectTypeOf({ ...base, kind: kind.order, expiresAt: 1 }).not.toExtend<Reservation>();
  });
});

/** The assets of a house that owns `assetIds`, with what happens to them. */
function assetsFor(
  assetIds: readonly string[],
  windows: readonly StockWindow[],
  rental: RentalPeriod,
) {
  return availabilityFor({ owned: assetIds, windows }, rental, noBuffers);
}

/** A transfer of one asset. */
function moveOf(id: string, windowKind: StockWindow['kind'], start: string, assetId: string) {
  const open = { start: at(start), end: Number.POSITIVE_INFINITY };
  return { ...windowOf(id, windowKind, open), assetIds: [assetId] };
}

describe('assets of serialised stock', () => {
  const monday = from('Mon 09:00', 'Mon 17:00');
  const friday = from('Fri 09:00', 'Fri 17:00');

  it('has none when each asset has a booking, although one unit is free all week', () => {
    const windows = [
      order('monday', monday, { assetIds: ['a'] }),
      order('friday', friday, { assetIds: ['b'] }),
    ];
    expect(assetsFor(['a', 'b'], windows, week)).toMatchObject({
      available: 1,
      freeThroughout: 1,
      freeAssets: [],
    });
    // With both bookings on one asset, the other is free: that is what staff can arrange.
    const moved = windows.map((window) => ({ ...window, assetIds: ['a'] }));
    expect(assetsFor(['a', 'b'], moved, week).freeAssets).toEqual(['b']);
  });

  it('has none when each asset is away for a part of the period, which nobody can arrange', () => {
    const windows = [
      moveOf('arrives', kind.transferIn, 'Wed 09:00', 'a'),
      moveOf('leaves', kind.transferOut, 'Thu 09:00', 'b'),
    ];
    expect(assetsFor(['b'], windows, week)).toMatchObject({
      available: 1,
      freeThroughout: 0,
      freeAssets: [],
    });
  });

  it('has an asset where its last transfer has taken it', () => {
    const arrived = moveOf('arrived', kind.transferIn, 'Mon 09:00', 'a');
    const leaves = moveOf('leaves', kind.transferOut, 'Wed 09:00', 'a');
    const back = moveOf('back', kind.transferIn, 'Fri 09:00', 'a');
    const none = { available: 0, freeAssets: [] };
    const one = { available: 1, freeAssets: ['a'] };
    // Whether the location has it in its stock already, still, or not at all, and in any order.
    for (const owned of [[], ['a']]) {
      for (const windows of [
        [arrived, leaves, back],
        [back, leaves, arrived],
      ]) {
        const during = (period: RentalPeriod) => assetsFor(owned, windows, period);
        expect(during(from('Mon 08:00', 'Mon 09:00'))).toMatchObject(none);
        expect(during(from('Mon 09:00', 'Wed 09:00'))).toMatchObject(one);
        expect(during(from('Wed 09:00', 'Fri 09:00'))).toMatchObject(none);
        expect(during(from('Fri 09:00', 'Fri 17:00'))).toMatchObject(one);
      }
      // Before its first transfer it was where that took it from.
      const [before, after] = [from('Mon 09:00', 'Wed 09:00'), from('Thu 09:00', 'Fri 09:00')];
      expect(assetsFor(owned, [leaves], before)).toMatchObject(one);
      expect(assetsFor(owned, [leaves], after)).toMatchObject(none);
    }
  });

  it('refuses two transfers of an asset at the same instant', () => {
    const windows = [
      moveOf('there', kind.transferOut, 'Wed 09:00', 'a'),
      moveOf('back', kind.transferIn, 'Wed 09:00', 'a'),
    ];
    expect(() => assetsFor(['a'], windows, week)).toThrow(RangeError);
    const twice = moveOf('again', kind.transferOut, 'Wed 09:00', 'a');
    expect(() => assetsFor(['a'], [...windows.slice(0, 1), twice], week)).toThrow(RangeError);
    // Of two assets, or of units that nobody can tell apart, they are no contradiction.
    const [there, back] = windows.map((window) => ({ ...window, assetIds: [] }));
    expect(assetsFor(['a'], windows.slice(0, 1), week).available).toBe(0);
    expect(
      answerFor(
        1,
        [there, back].filter((w) => w !== undefined),
        week,
      ).available,
    ).toBe(1);
    const other = moveOf('other', kind.transferIn, 'Wed 09:00', 'b');
    expect(assetsFor(['a'], [...windows.slice(0, 1), other], week).available).toBe(1);
  });

  it('has an asset of a supplier until its time is over, or until a transfer takes it away', () => {
    const here = windowOf('supplier', kind.subRental, from('Tue 09:00', 'Thu 09:00'), {
      assetIds: ['theirs'],
    });
    const leaves = moveOf('leaves', kind.transferOut, 'Wed 09:00', 'theirs');
    const back = moveOf('back', kind.transferIn, 'Wed 17:00', 'theirs');
    const during = (windows: readonly StockWindow[], period: RentalPeriod) => {
      const { available, freeAssets, lowest } = assetsFor([], windows, period);
      // The same without the name. After the end, a transfer without a way back would count for ever.
      const unnamed = windows.map((window) => ({ ...window, assetIds: [] }));
      expect(answerFor(0, unnamed, period).available).toBe(available);
      return [
        available,
        freeAssets?.length,
        lowest.flatMap((part) => part.causes.map((c) => c.id)),
      ];
    };
    const [before, first, second] = [
      from('Mon 09:00', 'Tue 09:00'),
      from('Tue 09:00', 'Wed 09:00'),
      from('Wed 09:00', 'Wed 17:00'),
    ];
    const [last, after] = [from('Wed 17:00', 'Thu 09:00'), from('Thu 09:00', 'Fri 17:00')];
    for (const windows of [[here], [here, leaves], [back, leaves, here]]) {
      expect(during(windows, before)).toEqual([0, 0, []]);
      expect(during(windows, first)).toEqual([1, 1, []]);
    }
    expect(during([here], second)).toEqual([1, 1, []]);
    expect(during([here, leaves], second)).toEqual([0, 0, ['leaves']]);
    expect(during([here, leaves], last)).toEqual([0, 0, ['leaves']]);
    expect(during([here, leaves, back], last)).toEqual([1, 1, []]);
    expect(during([here, leaves, back], after)).toEqual([0, 0, []]);
    // Its time is over, so no transfer is the reason any more.
    expect(assetsFor([], [here, leaves], after).lowest).toEqual([{ ...after, causes: [] }]);
    // A longer or a second sub-rental goes on.
    const longer = { ...here, id: 'longer', ...from('Wed 09:00', 'Fri 17:00') };
    const next = { ...here, id: 'next', ...from('Thu 09:00', 'Fri 17:00') };
    for (const more of [longer, next]) {
      expect(assetsFor([], [here, more], after).freeAssets).toEqual(['theirs']);
    }
    expect(assetsFor([], [here, leaves, next], after).freeAssets).toEqual(['theirs']);
  });

  it('is not brought back by a sub-rental of no length', () => {
    const leaves = moveOf('leaves', kind.transferOut, 'Tue 09:00', 'a');
    const nothing = windowOf('nothing', kind.subRental, from('Wed 09:00', 'Wed 09:00'), {
      assetIds: ['a'],
    });
    const visit = { ...nothing, id: 'visit', ...from('Mon 09:00', 'Fri 17:00') };
    const asked = from('Thu 09:00', 'Fri 17:00');
    const gone = { available: 0, freeAssets: [], lowest: [{ ...asked, causes: [leaves] }] };
    expect(assetsFor(['a'], [leaves, nothing], asked)).toMatchObject(gone);
    expect(assetsFor([], [visit, leaves, nothing], asked)).toMatchObject(gone);
  });

  it('blames only what took a unit away that was still here', () => {
    const visit = windowOf('visit', kind.subRental, from('Mon 09:00', 'Tue 09:00'), {
      assetIds: ['a'],
    });
    const late = moveOf('late', kind.transferOut, 'Wed 09:00', 'a');
    const causesAfter = (owned: string[], windows: StockWindow[]) =>
      assetsFor(owned, windows, from('Thu 09:00', 'Fri 17:00')).lowest.map(({ causes }) => causes);
    // The sub-rental was over before the transfer, as when there is no transfer.
    expect(causesAfter([], [visit])).toEqual([[]]);
    expect(causesAfter([], [visit, late])).toEqual([[]]);
    // At the same instant, it was over as well.
    expect(causesAfter([], [visit, { ...late, start: visit.end }])).toEqual([[]]);
    // Of two departures without a way back, the first one took it.
    const early = moveOf('early', kind.transferOut, 'Tue 09:00', 'a');
    expect(causesAfter(['a'], [late, early])).toEqual([[early]]);
    const back = moveOf('back', kind.transferIn, 'Tue 17:00', 'a');
    expect(causesAfter(['a'], [late, early, back])).toEqual([[late]]);
  });

  it('keeps a unit that arrives when its sub-rental is over, because the house has bought it', () => {
    const visit = windowOf('visit', kind.subRental, from('Mon 09:00', 'Tue 09:00'), {
      assetIds: ['a'],
    });
    const asked = from('Thu 09:00', 'Fri 17:00');
    expect(assetsFor([], [visit], asked).available).toBe(0);
    for (const arrival of ['Tue 09:00', 'Wed 09:00']) {
      const comes = moveOf('comes', kind.transferIn, arrival, 'a');
      expect(assetsFor([], [visit, comes], asked)).toMatchObject({
        available: 1,
        freeAssets: ['a'],
      });
    }
    // Until it arrives, it is not here, whether the stock lists it already or not.
    const comes = moveOf('comes', kind.transferIn, 'Wed 09:00', 'a');
    const between = from('Tue 09:00', 'Wed 09:00');
    for (const owned of [[], ['a']]) {
      expect(assetsFor(owned, [visit, comes], between)).toMatchObject({
        available: 0,
        freeAssets: [],
        lowest: [{ ...between, causes: [] }],
      });
      expect(assetsFor(owned, [visit, comes], asked).freeAssets).toEqual(['a']);
    }
    // One that arrives earlier is still that of the supplier.
    const early = moveOf('early', kind.transferIn, 'Mon 17:00', 'a');
    expect(assetsFor([], [visit, early], asked).available).toBe(0);
  });

  it('is not here before the transfer that brings it, whatever its old sub-rental and the stock say', () => {
    const availableAt = (owned: string[], windows: StockWindow[], period: RentalPeriod) => {
      const { available, freeAssets } = assetsFor(owned, windows, period);
      expect(freeAssets).toHaveLength(available);
      return available;
    };
    const visit = windowOf('visit', kind.subRental, from('Tue 09:00', 'Wed 09:00'), {
      assetIds: ['a'],
    });
    const comes = moveOf('comes', kind.transferIn, 'Thu 09:00', 'a');
    const periods = [
      from('Mon 09:00', 'Tue 09:00'),
      from('Tue 09:00', 'Wed 09:00'),
      from('Wed 09:00', 'Thu 09:00'),
      from('Thu 09:00', 'Fri 09:00'),
    ];
    for (const owned of [[], ['a']]) {
      const onEachDay = (windows: StockWindow[]) =>
        periods.map((period) => availableAt(owned, windows, period));
      expect(onEachDay([visit, comes])).toEqual([0, 1, 0, 1]);
      expect(onEachDay([comes])).toEqual([0, 0, 0, 1]);
      // The order of the records says nothing, and only the next transfer counts.
      const leaves = moveOf('leaves', kind.transferOut, 'Fri 09:00', 'a');
      expect(onEachDay([leaves, comes, visit])).toEqual([0, 1, 0, 1]);
    }
    // The next one takes it away, so it is here until then.
    const leaves = moveOf('leaves', kind.transferOut, 'Thu 09:00', 'a');
    const back = moveOf('back', kind.transferIn, 'Fri 09:00', 'a');
    expect(periods.map((period) => availableAt(['a'], [back, leaves, visit], period))).toEqual([
      1, 1, 1, 0,
    ]);
    // It arrives in the moment in which its sub-rental begins.
    const atOnce = moveOf('at once', kind.transferIn, 'Tue 09:00', 'a');
    expect(availableAt(['a'], [visit, atOnce], from('Mon 09:00', 'Tue 09:00'))).toBe(0);
  });

  it('stays after a sub-rental when the stock lists it, also when it had left before', () => {
    const left = moveOf('left', kind.transferOut, 'Mon 09:00', 'a');
    const again = windowOf('again', kind.subRental, from('Tue 09:00', 'Wed 09:00'), {
      assetIds: ['a'],
    });
    const asked = from('Wed 09:00', 'Fri 17:00');
    expect(assetsFor(['a'], [left, again], asked).freeAssets).toEqual(['a']);
    expect(assetsFor([], [left, again], asked).freeAssets).toEqual([]);
    // That a transfer once brought it says nothing about the time after the sub-rental.
    const came = moveOf('came', kind.transferIn, 'Mon 08:00', 'a');
    expect(assetsFor(['a'], [came, left, again], asked).freeAssets).toEqual(['a']);
  });

  it('is here before its first hire when the stock lists it, which only the caller can know', () => {
    const hired = windowOf('hired', kind.subRental, from('Tue 09:00', 'Fri 09:00'), {
      assetIds: ['a'],
    });
    const windows = [
      hired,
      moveOf('left', kind.transferOut, 'Wed 09:00', 'a'),
      moveOf('back', kind.transferIn, 'Fri 17:00', 'a'),
    ];
    const before = from('Mon 09:00', 'Mon 17:00');
    expect(assetsFor(['a'], windows, before).available).toBe(1);
    expect(assetsFor([], windows, before).available).toBe(0);
  });

  it('has a unit of a supplier at a second location only from its arrival to its end', () => {
    const named = { assetIds: ['theirs'] };
    const recorded = windowOf('recorded', kind.subRental, from('Tue 09:00', 'Thu 09:00'), named);
    const arrives = moveOf('arrives', kind.transferIn, 'Wed 09:00', 'theirs');
    const passed = { ...recorded, ...from('Wed 09:00', 'Thu 09:00') };
    const onEachDay = (windows: StockWindow[]) =>
      [
        from('Tue 09:00', 'Wed 09:00'),
        from('Wed 09:00', 'Thu 09:00'),
        from('Thu 09:00', 'Fri 09:00'),
      ].map((day) => assetsFor([], windows, day).available);
    // What a caller must not pass: it would stay for ever, or be here before it has arrived.
    expect(onEachDay([arrives])).toEqual([0, 1, 1]);
    expect(onEachDay([arrives, recorded])).toEqual([1, 1, 0]);
    expect(onEachDay([passed])).toEqual([0, 1, 0]);
  });

  it('keeps a unit that the house has bought when its old sub-rental ends', () => {
    const rented = windowOf('supplier', kind.subRental, from('Mon 09:00', 'Wed 09:00'), {
      assetIds: ['bought'],
    });
    const one = { available: 1, freeAssets: ['bought'] };
    expect(assetsFor(['bought'], [rented], from('Wed 09:00', 'Fri 17:00'))).toMatchObject(one);
    expect(assetsFor(['bought'], [rented], week)).toMatchObject(one);
    const later = { ...rented, ...from('Wed 09:00', 'Thu 09:00') };
    expect(assetsFor(['bought'], [later], week)).toMatchObject(one);
    const sold = moveOf('leaves', kind.transferOut, 'Thu 09:00', 'bought');
    expect(assetsFor(['bought'], [rented, sold], from('Thu 09:00', 'Fri 17:00'))).toMatchObject({
      available: 0,
      lowest: [{ causes: [sold] }],
    });
  });

  it('still needs a unit for an order whose asset is in repair', () => {
    const windows = [
      order('booked', week, { assetIds: ['a'] }),
      windowOf('broken', kind.repair, week, { assetIds: ['a'] }),
    ];
    expect(assetsFor(['a', 'b'], windows, week)).toMatchObject({
      available: 0,
      freeThroughout: 0,
      freeAssets: ['b'],
    });
  });

  it('misses an asset once that is not for rent for several reasons', () => {
    const until = { end: Number.POSITIVE_INFINITY };
    const named = { assetIds: ['a'] };
    const windows = [
      windowOf('due', kind.inspectionOverdue, { start: at('Mon 09:00'), ...until }, named),
      windowOf('broken', kind.repair, { start: at('Tue 09:00'), ...until }, named),
      windowOf('moved', kind.transferOut, { start: at('Wed 09:00'), ...until }, named),
    ];
    const answer = assetsFor(['a', 'b'], windows, week);
    const one = { available: 1, freeThroughout: 1, freeAssets: ['b'] };
    expect(answer).toMatchObject(one);
    expect(assetsFor(['a', 'b'], windows.slice(0, 2), week)).toMatchObject(one);
    // Once it is at the other location, only the transfer is the reason that it is not here.
    expect(answer.lowest.map(({ causes }) => causes.map(({ id }) => id))).toEqual([
      ['due'],
      ['due', 'broken'],
      ['moved'],
    ]);
    // Back from the other location, and still broken.
    const back = windowOf('back', kind.transferIn, { start: at('Thu 09:00'), ...until }, named);
    expect(assetsFor(['a', 'b'], [...windows, back], from('Thu 09:00', 'Fri 17:00'))).toMatchObject(
      {
        available: 1,
        freeAssets: ['b'],
      },
    );
  });

  it('misses an asset once that has an open quarantine and an open repair', () => {
    const open = { start: at('Mon 09:00'), end: Number.POSITIVE_INFINITY };
    const windows = [
      windowOf('fault', kind.quarantine, open, { assetIds: ['a'] }),
      windowOf('ticket', kind.repair, open, { assetIds: ['a'] }),
    ];
    expect(assetsFor(['a', 'b'], windows, week)).toMatchObject({ available: 1, freeAssets: ['b'] });
  });

  it('blames nothing that takes no unit', () => {
    const open = { start: at('Mon 09:00'), end: Number.POSITIVE_INFINITY };
    const left = moveOf('left', kind.transferOut, 'Sun 09:00', 'a');
    left.start -= 7 * 24 * hour;
    const causesOf = (owned: string[], windows: StockWindow[]) =>
      assetsFor(owned, windows, week).lowest.map(({ causes }) => causes.map(({ id }) => id));
    const repair = windowOf('repair', kind.repair, open, { assetIds: ['a'] });
    // It was never here.
    expect(causesOf([], [repair])).toEqual([[]]);
    // It has left, whether the stock still has it or not, and a repair takes nothing any more.
    expect(causesOf(['a'], [left, repair])).toEqual([['left']]);
    expect(causesOf([], [left, repair])).toEqual([['left']]);
    const planned = moveOf('planned', kind.transferOut, 'Wed 09:00', 'a');
    expect(causesOf([], [planned])).toEqual([['planned']]);
    const came = { ...left, id: 'came', kind: kind.transferIn, start: left.start - hour };
    expect(causesOf([], [left, came])).toEqual([['left']]);
    // A unit without a name is always one less.
    expect(causesOf([], [{ ...repair, quantity: 2 }])).toEqual([['repair']]);
  });

  it('misses an asset once that falls due while a customer has it', () => {
    const out = order('out', { start: 0, end: 10 }, { assetIds: ['a'], handedOver: ['a'] });
    const due = windowOf(
      'due',
      kind.inspectionOverdue,
      { start: 5, end: Number.POSITIVE_INFINITY },
      { assetIds: ['a'] },
    );
    const asked = { start: 6, end: 9 };
    const one = { available: 1, freeThroughout: 1, freeAssets: ['b'] };
    expect(assetsFor(['a', 'b'], [out, due], asked)).toMatchObject(one);
    // The same over the moment at which it falls due, and over the one at which the booking ends.
    expect(assetsFor(['a', 'b'], [out, due], { start: 2, end: 9 })).toMatchObject(one);
    expect(assetsFor(['a', 'b'], [out, due], { start: 6, end: 20 })).toMatchObject(one);
    // When the customer has not got it yet, the booking needs another one in its place.
    const reserved = { ...out, handedOver: [] };
    expect(assetsFor(['a', 'b'], [reserved, due], asked).available).toBe(0);
    // An asset of another location is none of this stock, and the customer has it.
    expect(assetsFor(['b'], [out], asked)).toMatchObject(one);
    // Nobody can tell units of bulk stock apart, whatever a window names.
    expect(availabilityFor({ owned: 2, windows: [out, due] }, asked, noBuffers)).toMatchObject({
      available: 0,
      freeThroughout: 0,
    });
  });

  it('blames no customer who has none of the units of this stock', () => {
    const answerOf = (owned: string[], windows: StockWindow[], rental: RentalPeriod) => {
      const { available, lowest, freeAssets } = assetsFor(owned, windows, rental);
      return {
        available,
        freeAssets,
        lowest: lowest.map(({ start, end, causes }) => [start, end, causes.map(({ id }) => id)]),
      };
    };
    const hired = windowOf('hired', kind.subRental, { start: 0, end: 10 }, { assetIds: ['s'] });
    const late = order('late', { start: 0, end: 15 }, { assetIds: ['s'], handedOver: ['s'] });
    // The sub-rental of `s` is over, and the customer is late with it.
    const after = { start: 11, end: 14 };
    const nobody = { available: 1, freeAssets: ['b'], lowest: [[11, 14, []]] };
    expect(answerOf(['b'], [hired, late], after)).toEqual(nobody);
    expect(answerOf(['b'], [hired], after)).toEqual(nobody);
    // The same with an asset of another location.
    expect(answerOf(['b'], [late], after)).toEqual(nobody);
    // Until the sub-rental ends, the customer has a unit of this stock.
    expect(answerOf(['b'], [hired, late], { start: 5, end: 14 }).lowest).toEqual([
      [5, 10, ['late']],
      [10, 14, []],
    ]);
    // With one unit more than those that it has, the order takes that one from here.
    const two = { ...late, quantity: 2 };
    expect(answerOf(['b'], [hired, two], after)).toMatchObject({
      available: 0,
      lowest: [[11, 14, ['late']]],
    });
    // An asset that the customer has not got yet needs another one in its place.
    const reserved = { ...late, handedOver: [] };
    expect(answerOf(['b'], [hired, reserved], after)).toMatchObject({
      available: 0,
      lowest: [[11, 14, ['late']]],
    });
    // One that a transfer has taken away, with the customer or not, is missing because of that.
    const left = windowOf(
      'left',
      kind.transferOut,
      { start: 11, end: Number.POSITIVE_INFINITY },
      { assetIds: ['s'] },
    );
    expect(answerOf(['b', 's'], [late, left], after)).toEqual({
      ...nobody,
      lowest: [[11, 14, ['left']]],
    });
  });

  it('names both reasons for an asset that a customer has and that is not for rent', () => {
    const out = order('out', week, { assetIds: ['a'], handedOver: ['a'] });
    const wednesday = { start: at('Wed 00:00'), end: Number.POSITIVE_INFINITY };
    for (const windowKind of [kind.inspectionOverdue, kind.repair, kind.quarantine]) {
      const idle = windowOf('idle', windowKind, wednesday, { assetIds: ['a'] });
      expect(assetsFor(['a', 'b'], [out, idle], week)).toMatchObject({
        available: 1,
        lowest: [
          { start: week.start, end: wednesday.start, causes: [out] },
          { start: wednesday.start, end: week.end, causes: [out, idle] },
        ],
      });
    }
  });

  it('needs another unit when a customer brings an asset back and still needs one', () => {
    const rented = order('rented', { start: 0, end: 10 }, { assetIds: ['a'], handedOver: ['a'] });
    const broken = windowOf(
      'broken',
      kind.quarantine,
      { start: 3, end: Number.POSITIVE_INFINITY },
      { assetIds: ['a'] },
    );
    const asked = { start: 4, end: 9 };
    // `b` has to go to the customer in the place of `a`, so `a` is no longer handed over.
    const replaced = { ...rented, handedOver: [] };
    expect(assetsFor(['a', 'b'], [replaced, broken], asked)).toMatchObject({
      available: 0,
      freeThroughout: 0,
      freeAssets: ['b'],
    });
    // As long as it is, the customer needs no other.
    expect(assetsFor(['a', 'b'], [rented, broken], asked).available).toBe(1);
  });

  it('refuses an asset that two claims have at the same time', () => {
    const first = order('first', { start: 0, end: 10 }, { assetIds: ['a'], handedOver: ['a'] });
    const second = { ...first, id: 'second', start: 9, end: 20 };
    const nothing = { ...first, id: 'nothing', start: 5, end: 5 };
    const third = { ...first, id: 'third', start: 20, end: 30 };
    const all = { start: 0, end: 40 };
    for (const windows of [
      [first, nothing, second, third],
      [third, second, first],
    ]) {
      expect(() => assetsFor(['a'], windows, all)).toThrow(RangeError);
      expect(() => assetsFor(['a'], windows, { start: 9, end: 10 })).toThrow(RangeError);
      expect(() => stockSteps({ owned: ['a'], windows }, all)).toThrow(RangeError);
      // Where only one of the two has it, the other one is no matter, and long after both neither is.
      expect(assetsFor(['a'], windows, { start: 0, end: 9 }).available).toBe(0);
      expect(assetsFor(['a'], windows, { start: 10, end: 40 }).available).toBe(0);
      expect(assetsFor(['a'], windows, { start: 30, end: 40 }).available).toBe(1);
    }
    expect(assetsFor(['a'], [first, nothing], { start: 0, end: 20 }).available).toBe(0);
    const later = { ...second, start: 10 };
    expect(assetsFor(['a'], [later, first], { start: 0, end: 20 }).available).toBe(0);
    // Two lines of one order are two claims too, when a unit goes out again as the replacement.
    const otherLine = { ...second, id: first.id };
    expect(() => assetsFor(['a'], [first, otherLine], all)).toThrow(RangeError);
    // One of them may have it, and the other one be allocated to it.
    const allocated = { ...second, handedOver: [] };
    expect(assetsFor(['a'], [first, allocated], { start: 0, end: 20 }).available).toBe(-1);
  });

  it('has an asset once that has arrived and whose transfer is still passed', () => {
    const windows = [
      windowOf(
        'arrived',
        kind.transferIn,
        { start: at('Mon 08:00'), end: Number.POSITIVE_INFINITY },
        { assetIds: ['a'] },
      ),
      order('booked', from('Tue 09:00', 'Wed 09:00'), { assetIds: ['a'] }),
    ];
    expect(assetsFor(['a'], windows, week)).toMatchObject({ available: 0, freeAssets: [] });
  });

  it('misses an asset once that came back damaged, while the buffer of its booking runs', () => {
    const back = at('Wed 10:00');
    const booked: Reservation = {
      ...reservation('booked', { start: at('Mon 09:00'), end: back }),
      assetIds: ['a'],
    };
    const damaged = windowOf(
      'damaged',
      kind.quarantine,
      { start: back, end: Number.POSITIVE_INFINITY },
      { assetIds: ['a'] },
    );
    const answerWith = (booking: Reservation) => {
      const windows = [...reservedWindows([booking], fourHoursAfter, 0), damaged];
      return assetsFor(['a', 'b'], windows, from('Wed 10:00', 'Fri 17:00'));
    };
    expect(answerWith({ ...booked, handedOver: ['a'] })).toMatchObject({
      available: 1,
      freeThroughout: 1,
      freeAssets: ['b'],
    });
    // A booking that never got it needs another one.
    expect(answerWith(booked)).toMatchObject({ available: 0, freeThroughout: 0 });
  });

  it('has an answer for very many assets and windows', () => {
    const owned = Array.from({ length: 5_000 }, (_, index) => `a${index}`);
    const windows = owned.flatMap((assetId) =>
      Array.from({ length: 15 }, (_, index) =>
        windowOf(
          `${assetId} ${index}`,
          kind.repair,
          { start: 10 * index, end: 10 * index + 5 },
          { assetIds: [assetId] },
        ),
      ),
    );
    const steps = stockSteps({ owned, windows }, { start: 0, end: 150 });
    expect(steps.map(({ free }) => free).slice(0, 3)).toEqual([0, 5_000, 0]);
  });

  it('counts the assets with a name and the units without one', () => {
    const windows = [
      windowOf('supplier', kind.subRental, week, { quantity: 3, assetIds: ['theirs'] }),
      windowOf('elsewhere', kind.quarantine, week, { assetIds: ['never here'] }),
    ];
    expect(assetsFor(['a'], windows, week)).toMatchObject({
      available: 4,
      freeAssets: ['a', 'theirs'],
    });
  });

  it('has no assets for bulk stock, whatever a window names', () => {
    const windows = [windowOf('broken', kind.repair, week, { quantity: 2, assetIds: ['a'] })];
    expect(availabilityFor({ owned: 10, windows }, week, noBuffers)).toMatchObject({
      available: 8,
      freeAssets: null,
    });
  });

  it('has an asset again at the instant at which its booking ends', () => {
    const windows = [order('monday', monday, { assetIds: ['a'] }), order('unknown', week)];
    expect(assetsFor(['a', 'b'], windows, from('Mon 17:00', 'Fri 17:00')).freeAssets).toEqual([
      'a',
      'b',
    ]);
    expect(assetsFor(['a', 'b'], windows, week).freeAssets).toEqual(['b']);
  });

  it.each([
    ['before the period', 'Sun 09:00', false],
    ['at its start', 'Mon 09:00', true],
    ['a minute into it', 'Mon 09:01', false],
  ])('has an asset of a transfer only if it is there all the time: %s', (_case, start, isFree) => {
    const arriving = windowOf(
      'arriving',
      kind.transferIn,
      { start: at(start), end: Number.POSITIVE_INFINITY },
      { assetIds: ['new'] },
    );
    expect(assetsFor([], [arriving], week).freeAssets).toEqual(isFree ? ['new'] : []);
  });

  it('has an asset again that comes back from another location', () => {
    const until = { end: Number.POSITIVE_INFINITY };
    const windows = [
      windowOf(
        'there',
        kind.transferOut,
        { start: at('Mon 09:00'), ...until },
        { assetIds: ['a'] },
      ),
      windowOf('back', kind.transferIn, { start: at('Wed 09:00'), ...until }, { assetIds: ['a'] }),
    ];
    expect(assetsFor(['a'], windows, from('Wed 09:00', 'Fri 17:00')).freeAssets).toEqual(['a']);
    expect(assetsFor(['a'], windows, week).freeAssets).toEqual([]);
  });

  it('has an asset of a sub-rental until it goes back, unless it is booked', () => {
    const here = windowOf('supplier', kind.subRental, week, { assetIds: ['theirs'] });
    expect(assetsFor([], [here], week).freeAssets).toEqual(['theirs']);
    expect(assetsFor([], [here], { start: week.start, end: week.end + 1 }).freeAssets).toEqual([]);
    const booked = order('booked', monday, { assetIds: ['theirs'] });
    expect(assetsFor([], [booked, here], week).freeAssets).toEqual([]);
  });
});
