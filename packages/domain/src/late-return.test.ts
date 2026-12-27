import { describe, expect, it } from 'vitest';
import {
  availabilityFor,
  type Reservation,
  reservedWindows,
  type StockWindow,
  stockWindowKind,
} from './availability.ts';
import { lateReturnOf } from './late-return.ts';
import type { Buffers, RentalPeriod } from './rental-period.ts';
import { instantOf, minuteOf } from './zoned-time.ts';

const hour = 3_600_000;
const noBuffers = { beforeMinutes: 0, afterMinutes: 0 };
const fourHoursAfter = { beforeMinutes: 0, afterMinutes: 240 };
const days = { Mon: '02', Tue: '03', Wed: '04', Thu: '05' };

/** `Mon 09:00` in Dubai, in the week of Monday, 2 March 2026. */
function at(local: string): number {
  const date = Object.entries(days).find(([day]) => local.startsWith(day))?.[1];
  return instantOf({ day: `2026-03-${date}`, minuteOfDay: minuteOf(local.slice(4)) }, 'Asia/Dubai');
}

type Order = Extract<Reservation, { kind: 'order' }>;

function orderOf(id: string, start: number, end: number, more: Partial<Order> = {}): Order {
  const rental = { start, end };
  return { id, kind: stockWindowKind.order, quantity: 1, assetIds: [], rental, ...more };
}

/** Due back on Monday at 10:00. */
const due = orderOf('due', at('Mon 08:00'), at('Mon 10:00'));

/** What the late order collides with. */
function ask(
  others: readonly Reservation[],
  {
    now = at('Mon 15:00'),
    owned = 1,
    buffers = fourHoursAfter,
    order = due,
  }: { now?: number; owned?: number | string[]; buffers?: Buffers; order?: Order } = {},
) {
  const stock = { owned, windows: reservedWindows(others, buffers, now) };
  const answer = lateReturnOf({ order, stock, buffers, now });
  return {
    collisions: answer?.collisions.map(({ window, from, missing }) => [window.id, from, missing]),
    toReallocate: answer?.toReallocate.map(({ id }) => id),
  };
}

const next = (start: string, more: Partial<Order> = {}) =>
  orderOf(start, at(start), at('Thu 17:00'), more);

describe('an order that is out (the worked examples of doc 02)', () => {
  it.each([
    ['Mon 09:00', fourHoursAfter, at('Mon 14:00'), false],
    ['Mon 10:00', fourHoursAfter, at('Mon 14:00'), false],
    ['Mon 15:00', fourHoursAfter, at('Mon 19:00'), true],
    ['Mon 15:00', noBuffers, at('Mon 15:00') + 1, true],
  ])('at %s', (local, buffers, end, isLate) => {
    const now = at(local);
    const [window] = reservedWindows([{ ...due, isOut: true }], buffers, now);
    expect(window).toMatchObject({ start: at('Mon 08:00'), end, isServed: true });
    const answer = lateReturnOf({ order: due, stock: { owned: 1, windows: [] }, buffers, now });
    expect(answer).toEqual(isLate ? { blockedUntil: end, collisions: [], toReallocate: [] } : null);
    // Once it is back, it blocks what was agreed.
    const [back] = reservedWindows([due], buffers, now);
    expect(back?.end).toBe(at('Mon 10:00') + buffers.afterMinutes * 60_000);
  });

  it('is late from the first moment after the agreed end', () => {
    const lateAt = (now: number) =>
      lateReturnOf({ order: due, stock: { owned: 1, windows: [] }, buffers: noBuffers, now });
    expect(lateAt(at('Mon 10:00'))).toBeNull();
    expect(lateAt(at('Mon 10:00') + 1)).not.toBeNull();
  });

  it('is not here now, so nobody else can have it now', () => {
    const now = at('Mon 15:00');
    const windows = reservedWindows([{ ...due, isOut: true }], noBuffers, now);
    const rental = { start: now, end: at('Tue 15:00') };
    expect(availabilityFor({ owned: 1, windows }, rental, noBuffers).available).toBe(0);
  });

  it('blocks its units from now on when it went out before its rental', () => {
    const early = orderOf('early', at('Tue 09:00'), at('Tue 17:00'), { isOut: true });
    const now = at('Mon 15:00');
    const windows = reservedWindows([early], noBuffers, now);
    expect(windows).toMatchObject([{ start: now, end: at('Tue 17:00') }]);
    const free = (start: string, end: string) =>
      availabilityFor({ owned: 1, windows }, { start: at(start), end: at(end) }, noBuffers)
        .available;
    expect(free('Mon 15:00', 'Mon 17:00')).toBe(0);
    expect(free('Tue 17:00', 'Wed 17:00')).toBe(1);
    // One that went out in time keeps its start, also when that is over.
    const [inTime] = reservedWindows([early], noBuffers, at('Tue 10:00'));
    expect(inTime).toMatchObject({ start: at('Tue 09:00') });
  });
});

describe('what a late order collides with (the worked examples of doc 02)', () => {
  const none = { collisions: [], toReallocate: [] };

  it('is nothing when the unit can be ready in time', () => {
    expect(ask([next('Mon 19:00')])).toEqual(none);
    expect(ask([next('Mon 19:00')], { now: at('Mon 15:01') })).toEqual({
      collisions: [['Mon 19:00', at('Mon 19:00'), 1]],
      toReallocate: [],
    });
  });

  it('is a booking that begins now, also without a buffer', () => {
    expect(ask([next('Mon 15:00')], { buffers: noBuffers }).collisions).toEqual([
      ['Mon 15:00', at('Mon 15:00'), 1],
    ]);
  });

  it('is nothing as long as other units are free', () => {
    expect(ask([next('Mon 18:00')], { owned: 2 })).toEqual(none);
    expect(ask([next('Mon 17:00'), next('Mon 18:00')], { owned: 2 }).collisions).toEqual([
      ['Mon 17:00', at('Mon 18:00'), 1],
      ['Mon 18:00', at('Mon 18:00'), 1],
    ]);
  });

  it('is each booking with its first moment and the worst one', () => {
    expect(ask([next('Mon 17:00'), next('Mon 18:00')]).collisions).toEqual([
      ['Mon 17:00', at('Mon 17:00'), 2],
      ['Mon 18:00', at('Mon 18:00'), 2],
    ]);
  });

  it('counts only the units that are still out', () => {
    const order = { ...due, quantity: 2 };
    expect(ask([next('Mon 18:00', { quantity: 2 })], { owned: 3, order }).collisions).toEqual([
      ['Mon 18:00', at('Mon 18:00'), 1],
    ]);
  });

  it('is what still waits now, and not what is over', () => {
    const others = [
      orderOf('over', at('Tue 09:00'), at('Tue 17:00')),
      orderOf('waiting', at('Tue 09:00'), at('Thu 17:00')),
    ];
    const now = at('Wed 15:00');
    expect(ask(others, { now }).collisions).toEqual([['waiting', now, 1]]);
  });

  it('is nothing from the time that the order had a right to', () => {
    // Two orders for one unit, late or not. The other one blocks until 13:30, and this one until 14:00.
    const now = at('Mon 12:30');
    expect(ask([orderOf('other', at('Mon 08:00'), at('Mon 09:30'))], { now })).toEqual(none);
    // This one has brought its unit back, which is being cleaned until 15:00.
    const back = orderOf('back', at('Mon 08:00'), at('Mon 11:00'));
    expect(ask([back], { now }).collisions).toEqual([]);
    const longer = orderOf('other', at('Mon 08:00'), at('Mon 13:00'));
    expect(ask([longer], { now }).collisions).toEqual([['other', at('Mon 14:00'), 1]]);
  });

  it('is a booking for the same asset, also without a shortage', () => {
    const order = { ...due, assetIds: ['a'], handedOver: ['a'] };
    const owned = ['a', 'b'];
    const allocated = next('Mon 18:00', { assetIds: ['a'] });
    expect(ask([allocated], { order, owned })).toEqual({
      collisions: [],
      toReallocate: ['Mon 18:00'],
    });
    expect(ask([{ ...allocated, assetIds: ['b'] }], { order, owned })).toEqual(none);
    expect(ask([next('Mon 19:00', { assetIds: ['a'] })], { order, owned })).toEqual(none);
    // With one asset it is both.
    expect(ask([allocated], { order, owned: ['a'] })).toEqual({
      collisions: [['Mon 18:00', at('Mon 18:00'), 1]],
      toReallocate: ['Mon 18:00'],
    });
  });

  it('is nothing for an asset that became overdue for its inspection while it was out', () => {
    const order = { ...due, assetIds: ['a'], handedOver: ['a'] };
    const now = at('Mon 15:00');
    const overdue: StockWindow = {
      id: 'overdue',
      kind: stockWindowKind.inspectionOverdue,
      quantity: 1,
      assetIds: ['a'],
      start: at('Mon 12:00'),
      end: Number.POSITIVE_INFINITY,
    };
    const windows = [...reservedWindows([next('Mon 18:00')], fourHoursAfter, now), overdue];
    const stock = { owned: ['a', 'b'], windows };
    expect(lateReturnOf({ order, stock, buffers: fourHoursAfter, now })).toMatchObject(none);
  });

  it('is a hold too, and never an order that is out or something that no customer waits for', () => {
    const hold: Reservation = {
      ...next('Mon 18:00'),
      kind: stockWindowKind.quoteHold,
      expiresAt: at('Tue 09:00'),
    };
    expect(ask([hold]).collisions).toHaveLength(1);
    const out = orderOf('out', at('Mon 08:00'), at('Mon 12:00'), { isOut: true });
    expect(ask([out]).collisions).toEqual([]);
    expect(ask([out, next('Mon 18:00')], { owned: 2 }).collisions).toEqual([
      ['Mon 18:00', at('Mon 18:00'), 1],
    ]);
    const now = at('Mon 15:00');
    const broken: StockWindow = {
      id: 'broken',
      kind: stockWindowKind.repair,
      quantity: 1,
      assetIds: [],
      start: now,
      end: Number.POSITIVE_INFINITY,
    };
    const stock = { owned: 1, windows: [broken] };
    expect(lateReturnOf({ order: due, stock, buffers: noBuffers, now })?.collisions).toEqual([]);
  });

  it('refuses a rental, buffers or a moment that make no sense', () => {
    const stock = { owned: 1, windows: [] };
    const now = at('Mon 15:00');
    const reversed = orderOf('due', at('Mon 10:00'), at('Mon 08:00'));
    const wrong = { beforeMinutes: 0, afterMinutes: Number.NaN };
    expect(() => lateReturnOf({ order: reversed, stock, buffers: noBuffers, now })).toThrow();
    expect(() => lateReturnOf({ order: due, stock, buffers: wrong, now })).toThrow(RangeError);
    for (const never of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => lateReturnOf({ order: due, stock, buffers: noBuffers, now: never })).toThrow(
        RangeError,
      );
    }
  });
});

/*
 * A shelf is watched hour by hour. The late units come back in the first moment after now, and are on the
 * shelf again when the hours of their buffer have passed. Nothing here knows of windows.
 */
describe('against a shelf that is watched hour by hour', () => {
  let state = 20_261_231;
  const random = (limit: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };

  interface Booking extends RentalPeriod {
    readonly id: string;
    readonly units: number;
    readonly isOut: boolean;
  }

  function randomBooking(id: string, now: number): Booking {
    const isOut = random(4) === 0;
    const start = isOut ? now + 5 - random(26) : random(50);
    const end = start + 1 + random(24);
    return { id, start, end, units: 1 + random(2), isOut };
  }

  it('names the same bookings, moments and numbers in 3,000 cases', () => {
    const seen = { late: 0, colliding: 0, spared: 0 };
    for (let run = 0; run < 3_000; run += 1) {
      const now = 20 + random(20);
      const late = { ...randomBooking('late', now), isOut: true };
      const others = ['p', 'q', 'r', 's'].slice(random(4)).map((id) => randomBooking(id, now));
      const [before, after] = [random(3), random(6)];
      const owned = random(6);

      /** Whether the units of a booking are missing on the shelf in the hour that begins at `time`. */
      const isAway = ({ start, end, isOut }: Booking, time: number) => {
        const isInPlan = time >= start - before && time < end + after;
        const isStillOut = isOut && time >= start - before && time <= now;
        const isBeingCleaned = isOut && time >= now && time < now + after;
        const isOutEarly = isOut && time >= now && time < end + after;
        return isInPlan || isStillOut || isBeingCleaned || isOutEarly;
      };
      const isPlanned = (time: number) => isAway({ ...late, isOut: false }, time);
      const isLate = now > late.end;
      const hours = Array.from({ length: 12 }, (_, index) => now + index).filter(
        (time) => isLate && isAway(late, time) && !isPlanned(time) && time >= late.end,
      );
      const collisions = others
        .filter(({ isOut, end }) => !isOut && end > now)
        .flatMap((booking) => {
          const short = hours
            .filter((time) => isAway(booking, time))
            .map((time) => ({
              time,
              missing: [late, ...others]
                .filter((some) => isAway(some, time))
                .reduce((sum, { units }) => sum + units, -owned),
            }))
            .filter(({ missing }) => missing > 0);
          const [first] = short;
          return first
            ? [[booking.id, first.time * hour, Math.max(...short.map((s) => s.missing))]]
            : [];
        });

      const buffers = { beforeMinutes: 60 * before, afterMinutes: 60 * after };
      const reservationOf = ({ id, start, end, units, isOut }: Booking) =>
        orderOf(id, start * hour, end * hour, { quantity: units, isOut });
      const windows = reservedWindows(others.map(reservationOf), buffers, now * hour);
      const answer = lateReturnOf({
        order: reservationOf(late),
        stock: { owned, windows },
        buffers,
        now: now * hour,
      });
      const label = `run ${run}`;
      expect(answer !== null, label).toBe(isLate);
      const given = answer?.collisions ?? [];
      expect(
        given.map(({ window, from, missing }) => [window.id, from, missing]),
        label,
      ).toEqual(collisions);
      seen.late += isLate ? 1 : 0;
      seen.colliding += collisions.length > 0 ? 1 : 0;
      seen.spared += isLate && others.length > 0 && collisions.length === 0 ? 1 : 0;
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(300);
  });
});
