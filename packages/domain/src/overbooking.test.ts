import { describe, expect, it } from 'vitest';
import { type StockWindow, stockWindowKind } from './availability.ts';
import { accessoryKind, type DemandLine } from './demand.ts';
import {
  decideOrder,
  overbookingPolicy,
  stockDecision,
  stockReason,
  stockWarning,
} from './overbooking.ts';
import type { RentalPeriod } from './rental-period.ts';

const { prevent, allowWithWarning } = overbookingPolicy;
const { confirm, confirmWithShortage, refuse } = stockDecision;
const { shortage, overbookingNotAllowed } = stockReason;
const { tooFewUnitsThroughout } = stockWarning;
const hour = 3_600_000;

function loose(id: string, itemId: string, quantity: number) {
  return { id, quantity, itemId, accessories: [] };
}

/** A line of lenses with accessories, one kind for each. */
function withAccessory(kind: 'mandatory' | 'default' | 'optional', itemId: string, chosen: number) {
  return {
    ...loose('line', 'lens', 1),
    accessories: [{ itemId, kind: accessoryKind[kind], quantityPerUnit: 1, chosen }],
  };
}

const items = ['camera', 'lens', 'light', 'filter'];
const noBuffers = { beforeMinutes: 0, afterMinutes: 0 };
/** The rental that is decided, and its two halves. */
const [whole, firstHalf, secondHalf] = [
  { start: 0, end: 10 },
  { start: 0, end: 5 },
  { start: 5, end: 10 },
];

/** How many units are free, or how many and how many of them for all the time. None if left out. */
type FreeUnits = Record<string, number | readonly [available: number, throughout: number]>;

/** An order as it was. With `outside` it had the first half only, and this is what the second half has. */
interface Before {
  readonly lines: readonly DemandLine[];
  readonly outside?: number | undefined;
}

/** A stock of an item with so many free units in each half. */
function stockWith(free: FreeUnits[string], outside?: number) {
  const [available, throughout] = typeof free === 'number' ? [free, free] : free;
  const window = (kind: StockWindow['kind'], quantity: number, period: RentalPeriod) =>
    quantity > 0 ? [{ id: 'some', kind, quantity, assetIds: [], ...period }] : [];
  const owned = 10;
  // Those that are there for a half come from a supplier, another one for each half.
  const windows = [
    ...window(stockWindowKind.order, owned - throughout, firstHalf),
    ...window(stockWindowKind.order, owned - (outside ?? throughout), secondHalf),
    ...window(stockWindowKind.subRental, available - throughout, firstHalf),
    ...window(stockWindowKind.subRental, available - throughout, secondHalf),
  ];
  return { stock: { owned, windows }, buffers: noBuffers };
}

/** Decides an order, or the change of one, with limits by item. */
function decide(
  lines: readonly DemandLine[],
  free: FreeUnits,
  {
    policy = prevent,
    limits = {},
    before,
  }: {
    policy?: Parameters<typeof decideOrder>[0]['policy'];
    limits?: Record<string, number>;
    before?: Before;
  } = {},
) {
  return decideOrder({
    lines,
    stocks: new Map(items.map((item) => [item, stockWith(free[item] ?? 0, before?.outside)])),
    rental: whole,
    before: before && {
      lines: before.lines,
      rental: before.outside === undefined ? whole : firstHalf,
    },
    policy,
    shortageLimits: new Map(Object.entries(limits)),
  });
}

describe('decideOrder (the worked examples of doc 02)', () => {
  it.each([
    { name: 'enough', needed: 2, free: 2, policy: prevent, decision: confirm },
    { name: 'one short, prevented', needed: 3, free: 2, policy: prevent, decision: refuse },
    {
      name: 'one short, limit 1',
      needed: 3,
      free: 2,
      policy: prevent,
      limits: { lens: 1 },
      decision: confirmWithShortage,
    },
    {
      name: 'two short, limit 1',
      needed: 4,
      free: 2,
      policy: prevent,
      limits: { lens: 1 },
      decision: refuse,
    },
    {
      name: 'one short, limit 0, allowed with a warning',
      needed: 3,
      free: 2,
      policy: allowWithWarning,
      limits: { lens: 0 },
      decision: refuse,
    },
    {
      name: 'four short, allowed with a warning',
      needed: 6,
      free: 2,
      policy: allowWithWarning,
      decision: confirmWithShortage,
    },
    {
      name: 'four short, allowed with a warning, limit 1',
      needed: 6,
      free: 2,
      policy: allowWithWarning,
      limits: { lens: 1 },
      decision: refuse,
    },
    {
      name: 'overbooked by one before, limit 1',
      needed: 1,
      free: -1,
      policy: prevent,
      limits: { lens: 1 },
      decision: refuse,
    },
  ])('$name', ({ needed, free, policy, limits, decision }) => {
    const code = decision === refuse ? overbookingNotAllowed : shortage;
    const options = limits ? { policy, limits } : { policy };
    expect(decide([loose('line', 'lens', needed)], { lens: free }, options)).toEqual([
      {
        lineId: 'line',
        decision,
        reasons: decision === confirm ? [] : [{ code, itemId: 'lens', missing: needed - free }],
        warnings: [],
        accessories: [],
      },
    ]);
  });

  it('gives each line the reasons of what it needs, in the order of the lines', () => {
    const kit = [
      { itemId: 'camera', quantityPerKit: 1 },
      { itemId: 'lens', quantityPerKit: 3 },
    ];
    const camera = { code: overbookingNotAllowed, itemId: 'camera', missing: 1 };
    const lens = { code: shortage, itemId: 'lens', missing: 2 };
    const expected = [
      { lineId: 'lenses', decision: confirmWithShortage, reasons: [lens] },
      { lineId: 'lights', decision: confirm, reasons: [] },
      // The worst answer decides, wherever it stands.
      { lineId: 'kits', decision: refuse, reasons: expect.arrayContaining([camera, lens]) },
    ];
    for (const components of [kit, kit.toReversed()]) {
      const lines = [
        loose('lenses', 'lens', 3),
        loose('lights', 'light', 1),
        { id: 'kits', quantity: 2, components },
      ];
      const free = { camera: 1, lens: 7, light: 5 };
      expect(decide(lines, free, { limits: { lens: 2 } })).toMatchObject(expected);
    }
  });

  it('refuses each of two lines that share a short model', () => {
    const lines = [loose('first', 'lens', 1), loose('second', 'lens', 1)];
    expect(decide(lines, { lens: 1 }).map(({ decision }) => decision)).toEqual([refuse, refuse]);
  });

  it('warns when too few units are there all the time', () => {
    const lines = [loose('line', 'camera', 2)];
    expect(decide(lines, { camera: [5, 1] })).toEqual([
      {
        lineId: 'line',
        decision: confirm,
        reasons: [],
        warnings: [{ code: tooFewUnitsThroughout, itemId: 'camera', missing: 1 }],
        accessories: [],
      },
    ]);
    expect(decide(lines, { camera: [5, 2] })).toMatchObject([{ decision: confirm, warnings: [] }]);
    // With a shortage, the shortage is the news.
    expect(decide(lines, { camera: [1, 0] })).toMatchObject([
      { decision: refuse, reasons: [{ missing: 1 }], warnings: [] },
    ]);
  });

  it('warns about units that change, and not about units without a name', () => {
    const windowOf = (
      id: string,
      kind: StockWindow['kind'],
      start: number,
      more: Partial<StockWindow> = {},
    ): StockWindow => ({
      id,
      kind,
      quantity: 1,
      assetIds: [],
      start,
      end: Number.POSITIVE_INFINITY,
      ...more,
    });
    const warningsFor = (owned: string[] | number, windows: StockWindow[], needed: number) => {
      const lines = [loose('line', 'camera', needed)];
      const stocks = new Map([['camera', { stock: { owned, windows }, buffers: noBuffers }]]);
      const [line] = decideOrder({
        lines,
        stocks,
        rental: whole,
        policy: prevent,
        shortageLimits: new Map(),
      });
      expect(line?.decision).toBe(confirm);
      return line?.warnings.map(({ missing }) => missing);
    };
    const supplier = windowOf('supplier', stockWindowKind.subRental, 0, { quantity: 2, end: 10 });
    expect(warningsFor([], [supplier], 2)).toEqual([]);
    // `c` stays, and both this booking and the other one would need it.
    const change = [
      windowOf('leaves', stockWindowKind.transferOut, 5, { assetIds: ['a'] }),
      windowOf('arrives', stockWindowKind.transferIn, 5, { assetIds: ['d'] }),
      windowOf('other', stockWindowKind.order, 0, { end: 10 }),
    ];
    expect(warningsFor(['a', 'c'], change, 1)).toEqual([1]);
    expect(warningsFor(['a', 'c'], change.slice(0, 2), 1)).toEqual([]);
    const bulk = change.map((window) => ({ ...window, assetIds: [] }));
    expect(warningsFor(1, bulk.slice(0, 2), 1)).toEqual([1]);
    // Another booking is covered by a unit of a supplier, and the unit of the house could stay (doc 06).
    const covered = { start: 3, end: 5 };
    const pair = [
      { ...windowOf('covered', stockWindowKind.order, 0), ...covered },
      { ...windowOf('its unit', stockWindowKind.subRental, 0), ...covered },
    ];
    expect(warningsFor(1, pair, 1)).toEqual([1]);
  });

  it.each([Number.NaN, -1, 0.5, Number.POSITIVE_INFINITY])('refuses a limit of %d', (limit) => {
    const lines = [loose('line', 'lens', 9)];
    expect(() => decide(lines, { lens: 1 }, { limits: { lens: limit } })).toThrow(RangeError);
  });

  it('prevents overbooking under a policy that it does not know', () => {
    const lines = [loose('line', 'lens', 2)];
    // As code without types can call it.
    const stocks = new Map([['lens', stockWith(1)]]);
    const order = { lines, stocks, rental: whole, shortageLimits: new Map() };
    for (const policy of ['allow', undefined]) {
      expect(Reflect.apply(decideOrder, null, [{ ...order, policy }])).toMatchObject([
        { decision: refuse },
      ]);
    }
  });

  it('needs the stock of every item', () => {
    const stocks = new Map([['camera', stockWith(5)]]);
    const kit = [
      { itemId: 'camera', quantityPerKit: 1 },
      { itemId: 'lens', quantityPerKit: 1 },
    ];
    const lines = [{ id: 'kits', quantity: 1, components: kit }];
    const order = { lines, stocks, rental: whole, policy: prevent, shortageLimits: new Map() };
    expect(() => decideOrder(order)).toThrow('lens');
  });
});

describe('accessories (the worked examples of doc 02)', () => {
  it.each(['default', 'optional'] as const)('a short %s one leaves its line good', (kind) => {
    const missing = [{ code: overbookingNotAllowed, itemId: 'filter', missing: 2 }];
    expect(decide([withAccessory(kind, 'filter', 3)], { lens: 1, filter: 1 })).toEqual([
      {
        lineId: 'line',
        decision: confirm,
        reasons: [],
        warnings: [],
        accessories: [{ itemId: 'filter', decision: refuse, reasons: missing, warnings: [] }],
      },
    ]);
  });

  it('a short mandatory one refuses its line', () => {
    const line = withAccessory('mandatory', 'filter', 3);
    expect(decide([line], { lens: 1, filter: 1 })).toMatchObject([
      { decision: refuse, reasons: [{ itemId: 'filter', missing: 2 }], accessories: [] },
    ]);
  });

  it('that can go take no unit from what a line cannot do without', () => {
    // One lens for the line, and another as a spare. There is only one.
    expect(decide([withAccessory('optional', 'lens', 1)], { lens: 1 })).toMatchObject([
      { decision: confirm, accessories: [{ itemId: 'lens', decision: refuse }] },
    ]);
    // The same when another line needs it.
    const lines = [loose('lights', 'light', 1), withAccessory('default', 'light', 1)];
    expect(decide(lines, { lens: 1, light: 1 })).toMatchObject([
      { lineId: 'lights', decision: confirm },
      { lineId: 'line', decision: confirm, accessories: [{ decision: refuse }] },
    ]);
  });

  it('that can go are left out of the warning about the line', () => {
    const line = withAccessory('optional', 'lens', 1);
    expect(decide([line], { lens: [5, 1] })).toEqual([
      {
        lineId: 'line',
        decision: confirm,
        reasons: [],
        warnings: [],
        accessories: [
          {
            itemId: 'lens',
            decision: confirm,
            reasons: [],
            warnings: [{ code: tooFewUnitsThroughout, itemId: 'lens', missing: 1 }],
          },
        ],
      },
    ]);
  });
});

describe('the change of an order (the worked examples of doc 02)', () => {
  /**
   * An order for lenses changes. By line, how many it had and has. Then how many are free without it, and
   * how many at the moments that are new to it.
   */
  function change(
    before: Record<string, number>,
    now: Record<string, number>,
    free: number,
    outside?: number,
  ) {
    const linesOf = (units: Record<string, number>) =>
      Object.entries(units).map(([id, quantity]) => loose(id, 'lens', quantity));
    const order = { lines: linesOf(before), outside };
    return decide(linesOf(now), { lens: free }, { before: order }).map((line) => [
      line.lineId,
      line.decision,
      line.reasons.map(({ missing }) => missing),
    ]);
  }

  it('is good when it makes a shortage smaller, or leaves it as it was', () => {
    // Another order has both units.
    expect(change({ a: 2 }, { a: 1 }, 0)).toEqual([['a', confirmWithShortage, [1]]]);
    expect(change({ a: 2 }, { a: 2 }, 0)).toEqual([['a', confirmWithShortage, [2]]]);
    // One line takes what the other gives up.
    expect(change({ a: 2, b: 1 }, { a: 1, b: 2 }, 0)).toEqual([
      ['a', confirmWithShortage, [2]],
      ['b', confirmWithShortage, [3]],
    ]);
  });

  it('gets the warning of a new order', () => {
    const lines = [loose('line', 'lens', 2)];
    expect(decide(lines, { lens: [5, 1] }, { before: { lines } })).toMatchObject([
      { decision: confirm, warnings: [{ code: tooFewUnitsThroughout, missing: 1 }] },
    ]);
  });

  it('has a right to a shortage only with an order that it changes', () => {
    // The lens is booked by somebody else. A request for two never held one.
    const lines = [loose('line', 'lens', 2)];
    expect(decide(lines, { lens: 0 })).toMatchObject([{ decision: refuse }]);
    expect(decide(lines, { lens: 0 }, { before: { lines } })).toMatchObject([
      { decision: confirmWithShortage },
    ]);
  });

  it('is refused when it makes a shortage larger', () => {
    expect(change({ a: 1 }, { a: 2 }, 0)).toEqual([['a', refuse, [2]]]);
    expect(change({ a: 1 }, { a: 3 }, 2)).toEqual([['a', refuse, [1]]]);
  });

  it('never refuses a line that needs no more than before, because another one does', () => {
    expect(change({ a: 2 }, { a: 2, b: 1 }, 2)).toEqual([
      ['a', confirm, []],
      ['b', refuse, [1]],
    ]);
    expect(change({ a: 2 }, { a: 1, b: 4 }, 1)).toEqual([
      ['a', confirm, []],
      ['b', refuse, [4]],
    ]);
    expect(change({ a: 2, b: 1 }, { a: 2, b: 2 }, 0)).toEqual([
      ['a', confirmWithShortage, [3]],
      ['b', refuse, [4]],
    ]);
  });

  it('can take the unit of an accessory that can go', () => {
    const spare = { itemId: 'lens', kind: accessoryKind.default, quantityPerUnit: 1, chosen: null };
    const a = { ...loose('a', 'camera', 1), accessories: [spare] };
    const before = { lines: [a, loose('b', 'lens', 1)] };
    const free = { camera: 1, lens: 2 };
    expect(decide([a, loose('b', 'lens', 2)], free, { before })).toMatchObject([
      {
        lineId: 'a',
        decision: confirm,
        accessories: [{ decision: refuse, reasons: [{ missing: 1 }] }],
      },
      { lineId: 'b', decision: confirm },
    ]);
    // Another accessory that can go takes none from it.
    const other = { ...spare, chosen: 2 };
    const b = { ...loose('b', 'camera', 1), accessories: [spare] };
    const more = { ...b, accessories: [other] };
    expect(decide([a, more], { camera: 2, lens: 2 }, { before: { lines: [a, b] } })).toMatchObject([
      { lineId: 'a', accessories: [{ decision: confirm }] },
      { lineId: 'b', accessories: [{ decision: refuse, reasons: [{ missing: 1 }] }] },
    ]);
  });

  it('counts in full what a line cannot do without, also against its own accessory', () => {
    const optional = { itemId: 'lens', kind: accessoryKind.optional, quantityPerUnit: 1 };
    const camera = { ...loose('a', 'camera', 1), accessories: [{ ...optional, chosen: 3 }] };
    const lenses = { ...loose('a', 'lens', 3), accessories: [{ ...optional, chosen: 1 }] };
    const before = { lines: [camera] };
    expect(decide([lenses], { lens: 3 }, { before })).toMatchObject([
      { decision: confirm, accessories: [{ decision: refuse, reasons: [{ missing: 1 }] }] },
    ]);
  });

  it('is refused for every line when the order moves to days with fewer units', () => {
    expect(change({ a: 2, b: 1 }, { a: 2, b: 1 }, 1, 1)).toEqual([
      ['a', refuse, [2]],
      ['b', refuse, [2]],
    ]);
    // It says all that is missing, also where it was missing before.
    expect(change({ a: 2 }, { a: 2 }, 0, 1)).toEqual([['a', refuse, [2]]]);
    // Without the new line, the others would fit there.
    expect(change({ a: 1 }, { a: 1, b: 1 }, 1, 1)).toEqual([
      ['a', confirm, []],
      ['b', refuse, [1]],
    ]);
  });

  it('may keep its shortage where it was, and make none on other days', () => {
    /** From the first to the last day. */
    const days = (first: number, last: number) => ({ start: (first - 1) * 24, end: last * 24 });
    const bookedBy = (id: string, period: RentalPeriod): StockWindow => ({
      id,
      kind: stockWindowKind.order,
      quantity: 1,
      assetIds: [],
      ...period,
    });
    const windows = [bookedBy('first', days(1, 2)), bookedBy('second', days(6, 10))];
    const stocks = new Map([['lens', { stock: { owned: 1, windows }, buffers: noBuffers }]]);
    const lines = [loose('line', 'lens', 1)];
    const move = (rentalBefore: RentalPeriod, rental: RentalPeriod, limit = 0) => {
      const before = { lines, rental: rentalBefore };
      const [line] = decideOrder({
        lines,
        stocks,
        rental,
        before,
        policy: prevent,
        shortageLimits: new Map([['lens', limit]]),
      });
      return line?.decision;
    };
    expect(move(days(1, 4), days(1, 4))).toBe(confirmWithShortage);
    expect(move(days(1, 4), days(1, 3))).toBe(confirmWithShortage);
    expect(move(days(1, 4), days(1, 5))).toBe(confirmWithShortage);
    expect(move(days(1, 4), days(3, 5))).toBe(confirm);
    expect(move(days(1, 4), days(1, 10))).toBe(refuse);
    expect(move(days(1, 4), days(6, 9))).toBe(refuse);
    expect(move(days(3, 5), days(6, 8))).toBe(refuse);
    // The same towards an earlier day.
    expect(move(days(6, 9), days(5, 9))).toBe(confirmWithShortage);
    expect(move(days(3, 5), days(2, 5))).toBe(refuse);
    expect(move(days(7, 9), days(2, 9))).toBe(refuse);
    // A limit counts for the new days as for a new order.
    expect(move(days(1, 4), days(1, 10), 1)).toBe(confirmWithShortage);
  });
});

/*
 * What an order needs is put on a table, unit by unit, and the free units are counted hour by hour. An
 * order is good when no hour of any item is shorter than the limit allows, or than the hour was with the
 * order as it stood. The rules by which the code looks at one line at a time are nowhere here.
 */
describe('against what is on the table hour by hour', () => {
  let state = 1;
  const next = (limit: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
  const needed = ['camera', 'lens'];
  const itemAt = (index: number) => needed[index] ?? 'lens';

  function randomLine(id: string): DemandLine {
    if (next(4) === 0) {
      const components = [
        { itemId: 'camera', quantityPerKit: 1 },
        { itemId: 'lens', quantityPerKit: 1 + next(2) },
      ];
      return { id, quantity: 1 + next(2), components };
    }
    const kinds = Object.values(accessoryKind);
    const accessories = Array.from({ length: next(3) }, () => ({
      itemId: itemAt(next(2)),
      kind: kinds[next(3)] ?? 'optional',
      quantityPerUnit: 1,
      chosen: next(3) === 0 ? null : next(3),
    }));
    return { id, quantity: 1 + next(3), itemId: itemAt(next(2)), accessories };
  }

  /** One unit on the table: which line put it there, and whether the line can do without it. */
  interface Unit {
    readonly item: string;
    readonly line: string;
    readonly isSpare: boolean;
  }

  function layOut(lines: readonly DemandLine[]): Unit[] {
    return lines.flatMap((line) => {
      const put = (item: string, count: number, isSpare = false): Unit[] =>
        Array.from({ length: Math.max(0, count) }, () => ({ item, line: line.id, isSpare }));
      if ('components' in line) {
        return line.components.flatMap((c) => put(c.itemId, c.quantityPerKit * line.quantity));
      }
      return [
        ...put(line.itemId, line.quantity),
        ...line.accessories.flatMap(({ itemId, kind, chosen }) => {
          const rule = kind === 'optional' ? 0 : line.quantity;
          return kind === 'mandatory'
            ? put(itemId, Math.max(rule, chosen ?? 0))
            : put(itemId, chosen ?? rule, true);
        }),
      ];
    });
  }

  /** Whole hours, with the hours before and after a rental in which its units are not free either. */
  interface Days {
    readonly from: number;
    readonly until: number;
  }

  function randomDays(): Days {
    const from = next(30);
    return { from, until: from + 1 + next(24) };
  }

  function rentalOf({ from, until }: Days): RentalPeriod {
    return { start: from * hour, end: until * hour };
  }

  interface Shelf {
    readonly owned: number;
    readonly bookings: readonly (Days & { readonly units: number })[];
    readonly before: number;
    readonly after: number;
  }

  function randomShelf(): Shelf {
    const bookings = Array.from({ length: next(4) }, () => ({
      ...randomDays(),
      units: 1 + next(2),
    }));
    return { owned: next(9), bookings, before: next(3), after: next(3) };
  }

  function stockOf({ owned, bookings, before, after }: Shelf) {
    const windows = bookings.map(
      ({ units, ...days }, index): StockWindow => ({
        id: `w${index}`,
        kind: stockWindowKind.order,
        quantity: units,
        assetIds: [],
        ...rentalOf(days),
      }),
    );
    const buffers = { beforeMinutes: 60 * before, afterMinutes: 60 * after };
    return { stock: { owned, windows }, buffers };
  }

  interface Change {
    readonly now: readonly Unit[];
    readonly days: Days;
    readonly then: readonly Unit[];
    readonly daysThen: Days;
  }

  /** For each hour in which the order blocks an item, how short it is, and how short it was before. */
  function hoursOf(item: string, shelf: Shelf, { now, days, then, daysThen }: Change) {
    const unitsOf = (units: readonly Unit[]) => units.filter((unit) => unit.item === item).length;
    const blocks = ({ from, until }: Days, time: number) =>
      time >= from - shelf.before && time < until + shelf.after;
    const length = unitsOf(now) === 0 ? 0 : days.until + shelf.after - days.from + shelf.before;
    return Array.from({ length }, (_, index) => {
      const time = days.from - shelf.before + index;
      const booked = shelf.bookings.filter(({ from, until }) => from <= time && time < until);
      const free = booked.reduce((left, { units }) => left - units, shelf.owned);
      return {
        short: unitsOf(now) - free,
        shortBefore: blocks(daysThen, time) ? unitsOf(then) - free : 0,
      };
    });
  }

  // Four times 1,000 cases, because a slow machine needs seconds for 4,000.
  const seeds = [20_261_229, 20_261_232, 20_261_233, 20_261_234];

  it.each(seeds)(
    'refuses exactly what leaves an hour too short, in 1,000 cases from %d',
    (seed) => {
      state = seed;
      const seen = new Map<string, number>();
      const count = (what: string) => seen.set(what, (seen.get(what) ?? 0) + 1);
      for (let run = 0; run < 1_000; run += 1) {
        const shelves = new Map(needed.map((item) => [item, randomShelf()]));
        const stocks = new Map([...shelves].map(([item, shelf]) => [item, stockOf(shelf)]));
        const lines = ['x', 'y', 'z'].slice(0, 1 + next(3)).map(randomLine);
        const days = randomDays();
        const isNew = next(4) === 0;
        const isSameDays = next(2) === 0;
        const daysThen = isSameDays ? days : randomDays();
        // Some lines stay, some have another quantity, and some are other lines.
        const linesThen = ['x', 'y', 'z'].slice(0, 1 + next(3)).map((id) => {
          const line = lines.find((some) => some.id === id);
          const how = next(3);
          return line && how > 0
            ? { ...line, quantity: how === 1 ? line.quantity : 1 + next(3) }
            : randomLine(id);
        });
        const policy = next(3) === 0 ? allowWithWarning : prevent;
        const shortageLimits = new Map(
          needed.flatMap((item): [string, number][] => (next(2) === 0 ? [] : [[item, next(3)]])),
        );
        const decideFor = (some: readonly DemandLine[]) =>
          decideOrder({
            lines: some,
            stocks,
            rental: rentalOf(days),
            before: isNew ? undefined : { lines: linesThen, rental: rentalOf(daysThen) },
            policy,
            shortageLimits,
          });
        const decisions = decideFor(lines);
        const then = isNew ? [] : layOut(linesThen);
        const label = `run ${run}`;

        /** The items that are too short in some hour, and those that are short at all. */
        const shortWith = (now: readonly Unit[]) => {
          const [tooShort, short]: [string[], string[]] = [[], []];
          for (const [item, shelf] of shelves) {
            const noLimit = policy === allowWithWarning ? Number.POSITIVE_INFINITY : 0;
            const limit = shortageLimits.get(item) ?? noLimit;
            const hours = hoursOf(item, shelf, { now, days, then, daysThen });
            if (hours.some((one) => one.short > Math.max(limit, one.shortBefore))) {
              tooShort.push(item);
            }
            if (hours.some((one) => one.short > 0)) {
              short.push(item);
            }
          }
          return { tooShort, short };
        };
        const reasonsOf = (all: readonly { reasons: (typeof decisions)[number]['reasons'] }[]) => {
          const reasons = all.flatMap((one) => one.reasons);
          const itemsOf = (some: typeof reasons) =>
            needed.filter((item) => some.some(({ itemId }) => itemId === item));
          return {
            tooShort: itemsOf(reasons.filter(({ code }) => code === overbookingNotAllowed)),
            short: itemsOf(reasons),
          };
        };
        const table = layOut(lines);
        // With everything, and with only what the lines cannot do without.
        const all = shortWith(table);
        const required = shortWith(table.filter(({ isSpare }) => !isSpare));
        const everything = decisions.flatMap((line) => [line, ...line.accessories]);
        expect(reasonsOf(everything), label).toEqual(all);
        expect(reasonsOf(decisions), label).toEqual(required);

        // The accessories that can go change nothing for the lines.
        const withoutSpares = lines.map((line) =>
          'components' in line
            ? line
            : {
                ...line,
                accessories: line.accessories.filter(
                  ({ kind }) => kind === accessoryKind.mandatory,
                ),
              },
        );
        expect(decideFor(withoutSpares), label).toEqual(
          decisions.map((line) => ({ ...line, accessories: [] })),
        );
        // Nor does the order of the lines.
        const sorted = (all: typeof decisions) =>
          all.map(({ lineId, decision, accessories }) => ({
            lineId,
            decision,
            accessories: accessories.toSorted((a, b) => a.itemId.localeCompare(b.itemId)),
          }));
        expect(sorted(decideFor(lines.toReversed()).toReversed()), label).toEqual(
          sorted(decisions),
        );
        // On the same days, a line that needs no more than before is good.
        const unitsOf = (units: readonly Unit[], id: string, item: string) =>
          units.filter((unit) => !unit.isSpare && unit.line === id && unit.item === item).length;
        for (const { lineId, decision } of decisions) {
          const isLarger = needed.some(
            (item) => unitsOf(table, lineId, item) > unitsOf(then, lineId, item),
          );
          if (isSameDays && !isLarger) {
            expect(decision, label).not.toBe(refuse);
            count('no more than before');
          }
          count(`${decision} ${isNew}`);
        }
        if (required.tooShort.length < all.tooShort.length) {
          count('only an accessory is too short');
        }
      }
      // Each of them often enough: three decisions for orders and for changes, and the two others.
      expect(seen.size).toBe(8);
      expect(Math.min(...seen.values())).toBeGreaterThan(50);
    },
  );
});
