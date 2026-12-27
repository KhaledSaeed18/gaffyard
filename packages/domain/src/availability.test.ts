import { describe, expect, it } from 'vitest';
import {
  availabilityFor,
  reservedWindows,
  type StockWindow,
  stockSteps,
  stockWindowKind,
} from './availability.ts';
import type { Buffers, RentalPeriod } from './rental-period.ts';
import { instantOf } from './zoned-time.ts';

const kind = stockWindowKind;
const hour = 3_600_000;
const noBuffers = { beforeMinutes: 0, afterMinutes: 0 };
const fourHoursAfter = { beforeMinutes: 0, afterMinutes: 240 };

/** Days of the week of Monday, 2 March 2026, as doc 02 writes them. */
const days = { Mon: '02', Tue: '03', Wed: '04', Thu: '05', Fri: '06', Sat: '07', Sun: '08' };

/** `Mon 09:00` in the zone. */
function at(local: string, timeZone = 'Asia/Dubai'): number {
  const [, name, hours, minutes] = /^(\w+) (\d+):(\d+)$/.exec(local) ?? [];
  const date = Object.entries(days).find(([day]) => day === name)?.[1];
  return instantOf(
    { day: `2026-03-${date}`, minuteOfDay: Number(hours) * 60 + Number(minutes) },
    timeZone,
  );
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
      [{ ...order('last', from('Mon 09:00', 'Wed 10:00')), kind: kind.order, expiresAt: null }],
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
    ['an inspection that is due', kind.inspectionOverdue],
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
      [
        {
          ...order('saturday', from('Sat 10:00', 'Sat 18:00', losAngeles)),
          kind: kind.order,
          expiresAt: null,
        },
      ],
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
  const reservations = [
    { ...order('order', rental), kind: kind.order, expiresAt: null },
    { ...order('hold', rental), kind: kind.quoteHold, expiresAt: at('Wed 12:00') },
    { ...order('added', rental), kind: kind.pendingLines, expiresAt: at('Tue 12:00') },
  ];
  const idsAt = (now: number) =>
    reservedWindows(reservations, noBuffers, now).map((window) => window.id);

  it('counts a hold for the whole rental until it expires, and then no more', () => {
    expect(idsAt(at('Mon 12:00'))).toEqual(['order', 'hold', 'added']);
    expect(idsAt(at('Wed 12:00') - 1)).toEqual(['order', 'hold']);
    expect(idsAt(at('Wed 12:00'))).toEqual(['order']);
  });

  it('adds the buffers and keeps the rest', () => {
    const windows = reservedWindows(
      [
        {
          id: 'hold',
          kind: kind.quoteHold,
          quantity: 3,
          assetIds: ['a'],
          expiresAt: at('Wed 12:00'),
          ...rental,
        },
      ],
      { beforeMinutes: 60, afterMinutes: 120 },
      at('Mon 09:00'),
    );
    expect(windows).toEqual([
      {
        id: 'hold',
        kind: 'quote_hold',
        quantity: 3,
        assetIds: ['a'],
        ...from('Thu 08:00', 'Fri 19:00'),
      },
    ]);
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

describe('assets of serialised stock', () => {
  const monday = from('Mon 09:00', 'Mon 17:00');
  const friday = from('Fri 09:00', 'Fri 17:00');

  it('has none when each asset has a booking, although one unit is free all week', () => {
    const windows = [
      order('monday', monday, { assetIds: ['a'] }),
      order('friday', friday, { assetIds: ['b'] }),
    ];
    expect(assetsFor(['a', 'b'], windows, week)).toMatchObject({ available: 1, freeAssets: [] });
    // With both bookings on one asset, the other is free: that is what staff can arrange.
    const moved = windows.map((window) => ({ ...window, assetIds: ['a'] }));
    expect(assetsFor(['a', 'b'], moved, week).freeAssets).toEqual(['b']);
  });

  it('has none when each asset is away for a part of the period, which nobody can arrange', () => {
    const windows = [
      windowOf('first', kind.quarantine, from('Mon 09:00', 'Wed 09:00'), { assetIds: ['a'] }),
      windowOf('second', kind.quarantine, from('Thu 09:00', 'Fri 17:00'), { assetIds: ['b'] }),
    ];
    expect(assetsFor(['a', 'b'], windows, week)).toMatchObject({ available: 1, freeAssets: [] });
  });

  it('still needs a unit for an order whose asset is in repair', () => {
    const windows = [
      order('booked', week, { assetIds: ['a'] }),
      windowOf('broken', kind.repair, week, { assetIds: ['a'] }),
    ];
    expect(assetsFor(['a', 'b'], windows, week)).toMatchObject({ available: 0, freeAssets: ['b'] });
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
    expect(answer).toMatchObject({ available: 1, freeAssets: ['b'] });
    expect(answer.lowest.at(-1)?.causes.map((cause) => cause.id)).toEqual([
      'due',
      'broken',
      'moved',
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

describe('against a slow count', () => {
  /** The MINSTD generator: whole numbers below `limit` that are the same on every run. */
  function generator(seed: number): (limit: number) => number {
    let state = seed;
    return (limit) => {
      state = (state * 48_271) % 2_147_483_647;
      return state % limit;
    };
  }

  const comes: readonly string[] = [kind.transferIn, kind.subRental];
  const claims: readonly string[] = [kind.order, kind.quoteHold, kind.pendingLines];
  const everyAsset = ['a', 'b', 'c', 'd'];

  it('gives the same number, moments, causes and assets for each hour of 1,000 cases', () => {
    const next = generator(20_261_227);
    const kinds = Object.values(kind);
    for (let run = 0; run < 1_000; run += 1) {
      const isBulk = run % 2 === 0;
      // The house has assets a and b, or a number of bulk units.
      const owned = isBulk ? next(6) : ['a', 'b'];
      const windows = Array.from({ length: next(14) }, (_, index): StockWindow => {
        const start = next(72) - 12;
        const quantity = 1 + next(3);
        return {
          id: `w${index}`,
          kind: kinds[next(kinds.length)] ?? kind.order,
          quantity,
          assetIds: everyAsset.slice(next(4)).slice(0, next(quantity + 1)),
          start: start * hour,
          end: next(8) === 0 ? Number.POSITIVE_INFINITY : (start + next(30)) * hour,
        };
      });
      const start = next(48);
      const rental = { start: start * hour, end: (start + 1 + next(24)) * hour };
      const buffers = { beforeMinutes: 60 * next(4), afterMinutes: 60 * next(4) };
      const first = rental.start - buffers.beforeMinutes * 60_000;
      const last = rental.end + buffers.afterMinutes * 60_000;

      // Everything starts and ends on a full hour, so one look at each hour sees it all.
      const hours: { instant: number; free: number; causes: string[] }[] = [];
      const alwaysFree = new Set(everyAsset);
      for (let instant = first; instant < last; instant += hour) {
        const here = windows.filter((w) => w.start <= instant && instant < w.end);
        let free = typeof owned === 'number' ? owned : 0;
        for (const { kind: windowKind, quantity, assetIds } of here) {
          const nameless = isBulk ? quantity : quantity - assetIds.length;
          if (claims.includes(windowKind)) {
            free -= quantity;
          } else {
            free += comes.includes(windowKind) ? nameless : -nameless;
          }
        }
        for (const asset of isBulk ? [] : everyAsset) {
          const about = here.filter((w) => w.assetIds.includes(asset)).map((w) => w.kind);
          const arrived = about.filter((k) => comes.includes(k)).length + (asset < 'c' ? 1 : 0);
          const left = about.filter((k) => k === kind.transferOut).length;
          const rest = about.filter(
            (k) => !comes.includes(k) && !claims.includes(k) && k !== kind.transferOut,
          );
          const isForRent = arrived > left && rest.length === 0;
          free += isForRent ? 1 : 0;
          if (!isForRent || about.some((k) => claims.includes(k))) {
            alwaysFree.delete(asset);
          }
        }
        const causes = here.filter((w) => !comes.includes(w.kind)).map((w) => w.id);
        hours.push({ instant, free, causes });
      }
      const least = Math.min(...hours.map(({ free }) => free));

      const label = `run ${run}`;
      const steps = stockSteps({ owned, windows }, { start: first, end: last });
      const answer = availabilityFor({ owned, windows }, rental, buffers);
      expect(answer.available, label).toBe(least);
      expect(answer.freeAssets?.toSorted() ?? null, label).toEqual(isBulk ? null : [...alwaysFree]);
      for (const { instant, free, causes } of hours) {
        const isIn = (part: RentalPeriod) => part.start <= instant && instant < part.end;
        expect(steps.filter(isIn), label).toMatchObject([{ free }]);
        expect(
          answer.lowest.filter(isIn).map((part) => part.causes.map((cause) => cause.id)),
          label,
        ).toEqual(free === least ? [causes] : []);
      }
    }
  });
});
