import { describe, expect, it } from 'vitest';
import {
  availabilityFor,
  freeAssets,
  reservedWindows,
  type StockWindow,
  stockSteps,
  stockWindowKind,
} from './availability.ts';
import { blockedWindow, type RentalPeriod } from './rental-period.ts';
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
function answerFor(owned: number, windows: readonly StockWindow[], period: RentalPeriod) {
  const { available, lowest } = availabilityFor({ owned, windows }, period);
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
    expect(answerFor(1, [next], blockedWindow(rental, fourHoursAfter))).toEqual({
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

  it('still needs a unit for an order whose asset is in repair', () => {
    const windows = [
      order('booked', week, { assetIds: ['a'] }),
      windowOf('broken', kind.repair, week, { assetIds: ['a'] }),
    ];
    expect(answerFor(2, windows, week).available).toBe(0);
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
    expect(() => answerFor(1, [], period)).toThrow(RangeError);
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

describe('freeAssets', () => {
  const monday = from('Mon 09:00', 'Mon 17:00');
  const friday = from('Fri 09:00', 'Fri 17:00');

  it('has none when each asset has a booking, although one unit is free all week', () => {
    const windows = [
      order('monday', monday, { assetIds: ['a'] }),
      order('friday', friday, { assetIds: ['b'] }),
    ];
    expect(availabilityFor({ owned: 2, windows }, week).available).toBe(1);
    expect(freeAssets(['a', 'b'], windows, week)).toEqual([]);
    // With both bookings on one asset, the other is free: that is what staff can arrange.
    const moved = windows.map((window) => ({ ...window, assetIds: ['a'] }));
    expect(freeAssets(['a', 'b'], moved, week)).toEqual(['b']);
  });

  it('has none when each asset is away for a part of the period, which nobody can arrange', () => {
    const windows = [
      windowOf('first', kind.quarantine, from('Mon 09:00', 'Wed 09:00'), { assetIds: ['a'] }),
      windowOf('second', kind.quarantine, from('Thu 09:00', 'Fri 17:00'), { assetIds: ['b'] }),
    ];
    expect(availabilityFor({ owned: 2, windows }, week).available).toBe(1);
    expect(freeAssets(['a', 'b'], windows, week)).toEqual([]);
  });

  it('has an asset again at the instant at which its booking ends', () => {
    const windows = [order('monday', monday, { assetIds: ['a'] }), order('unknown', week)];
    expect(freeAssets(['a', 'b'], windows, from('Mon 17:00', 'Fri 17:00'))).toEqual(['a', 'b']);
    expect(freeAssets(['a', 'b'], windows, week)).toEqual(['b']);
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
    expect(freeAssets([], [arriving], week)).toEqual(isFree ? ['new'] : []);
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
    expect(freeAssets(['a'], windows, from('Wed 09:00', 'Fri 17:00'))).toEqual(['a']);
    expect(freeAssets(['a'], windows, week)).toEqual([]);
  });

  it('has an asset of a sub-rental until it goes back, unless it is booked', () => {
    const here = windowOf('supplier', kind.subRental, week, { assetIds: ['theirs'] });
    expect(freeAssets([], [here], week)).toEqual(['theirs']);
    expect(freeAssets([], [here], { start: week.start, end: week.end + 1 })).toEqual([]);
    const booked = order('booked', monday, { assetIds: ['theirs'] });
    expect(freeAssets([], [booked, here], week)).toEqual([]);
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

  const adds: readonly string[] = [kind.transferIn, kind.subRental];
  const assets = ['a', 'b', 'c', 'd'];

  it('gives the same number, moments, causes and assets for each hour of 500 cases', () => {
    const next = generator(20_261_227);
    const kinds = Object.values(kind);
    for (let run = 0; run < 500; run += 1) {
      const owned = next(6);
      const windows = Array.from({ length: next(14) }, (_, index): StockWindow => {
        const start = next(72) - 12;
        const quantity = 1 + next(3);
        return {
          id: `w${index}`,
          kind: kinds[next(kinds.length)] ?? kind.order,
          quantity,
          assetIds: assets.slice(next(4)).slice(0, next(quantity + 1)),
          start: start * hour,
          end: next(8) === 0 ? Number.POSITIVE_INFINITY : (start + next(30)) * hour,
        };
      });
      const start = next(48);
      const period = { start: start * hour, end: (start + 1 + next(24)) * hour };

      // Everything starts and ends on a full hour, so one look at each hour sees it all.
      const hours: { instant: number; free: number; causes: string[] }[] = [];
      const alwaysFree = new Set(assets);
      for (let instant = period.start; instant < period.end; instant += hour) {
        const here = windows.filter((w) => w.start <= instant && instant < w.end);
        const coming = here.filter((w) => adds.includes(w.kind));
        const going = here.filter((w) => !adds.includes(w.kind));
        const units = (list: StockWindow[]) => list.reduce((sum, w) => sum + w.quantity, 0);
        hours.push({
          instant,
          free: owned + units(coming) - units(going),
          causes: going.map((w) => w.id),
        });
        const named = (list: StockWindow[], asset: string) =>
          list.filter((w) => w.assetIds.includes(asset)).length;
        for (const asset of alwaysFree) {
          // The house owns a and b.
          const present = (asset < 'c' ? 1 : 0) + named(coming, asset);
          if (present <= named(going, asset)) {
            alwaysFree.delete(asset);
          }
        }
      }
      const least = Math.min(...hours.map(({ free }) => free));

      const steps = stockSteps({ owned, windows }, period);
      const { available, lowest } = answerFor(owned, windows, period);
      expect(available, `run ${run}`).toBe(least);
      for (const { instant, free, causes } of hours) {
        const isIn = (part: RentalPeriod) => part.start <= instant && instant < part.end;
        expect(steps.filter(isIn), `run ${run}`).toMatchObject([{ free }]);
        expect(
          lowest.filter(isIn).map((part) => part.causes),
          `run ${run}`,
        ).toEqual(free === least ? [causes] : []);
      }
      expect(new Set(freeAssets(['a', 'b'], windows, period)), `run ${run}`).toEqual(alwaysFree);
    }
  });
});
