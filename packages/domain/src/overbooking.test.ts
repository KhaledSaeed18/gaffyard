import { describe, expect, it } from 'vitest';
import { type StockWindow, stockSteps, stockWindowKind } from './availability.ts';
import {
  accessoryKind,
  availabilityOfLines,
  type DemandLine,
  demandOf,
  type ItemAnswer,
} from './demand.ts';
import {
  decideLines,
  overbookingPolicy,
  stockDecision,
  stockReason,
  stockWarning,
} from './overbooking.ts';
import { blockedWindow, type RentalPeriod } from './rental-period.ts';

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

/** What lines need, and what there is: how many units, and how many of them for all the time. */
function answersFor(
  lines: readonly DemandLine[],
  free: Record<string, number | [available: number, throughout: number]>,
): ItemAnswer[] {
  return demandOf(lines).map((demand) => {
    const units = free[demand.itemId] ?? 0;
    const [available, freeThroughout] = typeof units === 'number' ? [units, units] : units;
    return { ...demand, availability: { available, freeThroughout, lowest: [], freeAssets: null } };
  });
}

/** Decides an order, or the change of one, with limits by item. */
function decide(
  lines: readonly DemandLine[],
  free: Parameters<typeof answersFor>[1],
  {
    policy = prevent,
    limits = {},
    answersBefore = [],
  }: {
    policy?: Parameters<typeof decideLines>[0]['policy'];
    limits?: Record<string, number>;
    answersBefore?: ItemAnswer[];
  } = {},
) {
  return decideLines({
    lines,
    answers: answersFor(lines, free),
    answersBefore,
    policy,
    shortageLimits: new Map(Object.entries(limits)),
  });
}

describe('decideLines (the worked examples of doc 02)', () => {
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
    const lines = [
      loose('lenses', 'lens', 3),
      loose('lights', 'light', 1),
      { id: 'kits', quantity: 2, components: kit },
    ];
    const camera = { code: overbookingNotAllowed, itemId: 'camera', missing: 1 };
    const lens = { code: shortage, itemId: 'lens', missing: 2 };
    const answers = answersFor(lines, { camera: 1, lens: 7, light: 5 });
    const expected = [
      { lineId: 'lenses', decision: confirmWithShortage, reasons: [lens] },
      { lineId: 'lights', decision: confirm, reasons: [] },
      // The worst answer decides, wherever it stands.
      { lineId: 'kits', decision: refuse, reasons: expect.arrayContaining([camera, lens]) },
    ];
    for (const some of [answers, answers.toReversed()]) {
      const shortageLimits = new Map([['lens', 2]]);
      expect(
        decideLines({ lines, answers: some, answersBefore: [], policy: prevent, shortageLimits }),
      ).toMatchObject(expected);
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
    const rental = { start: 0, end: 10 };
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
      const buffers = { beforeMinutes: 0, afterMinutes: 0 };
      const stocks = new Map([['camera', { stock: { owned, windows }, buffers }]]);
      const [line] = decideLines({
        lines,
        answers: availabilityOfLines(lines, stocks, rental),
        answersBefore: [],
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
  });

  it.each([Number.NaN, -1, 0.5, Number.POSITIVE_INFINITY])('refuses a limit of %d', (limit) => {
    const lines = [loose('line', 'lens', 9)];
    expect(() => decide(lines, { lens: 1 }, { limits: { lens: limit } })).toThrow(RangeError);
  });

  it('prevents overbooking under a policy that it does not know', () => {
    const lines = [loose('line', 'lens', 2)];
    // As code without types can call it.
    const answers = answersFor(lines, { lens: 1 });
    const order = { lines, answers, answersBefore: [], shortageLimits: new Map() };
    for (const policy of ['allow', undefined]) {
      expect(Reflect.apply(decideLines, null, [{ ...order, policy }])).toMatchObject([
        { decision: refuse },
      ]);
    }
  });

  it('refuses to decide a line that no answer is about', () => {
    const answers = answersFor([loose('line', 'lens', 1)], { lens: 1 });
    const lines = [loose('other', 'lens', 1)];
    const shortageLimits = new Map<string, number>();
    expect(() =>
      decideLines({ lines, answers, answersBefore: [], policy: prevent, shortageLimits }),
    ).toThrow(RangeError);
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
});

describe('the change of an order (the worked examples of doc 02)', () => {
  /** An order for lenses changes. By line, how many it had and has, and how many are free without it. */
  function change(
    before: Record<string, number>,
    now: Record<string, number>,
    free: number,
    freeBefore = free,
  ) {
    const linesOf = (units: Record<string, number>) =>
      Object.entries(units).map(([id, quantity]) => loose(id, 'lens', quantity));
    const answersBefore = answersFor(linesOf(before), { lens: freeBefore });
    return decide(linesOf(now), { lens: free }, { answersBefore }).map((line) => [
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

  it('is refused for every line when the order moves to days with fewer units', () => {
    expect(change({ a: 2, b: 1 }, { a: 2, b: 1 }, 1, 3)).toEqual([
      ['a', refuse, [2]],
      ['b', refuse, [2]],
    ]);
    // Without the new line, the others would fit there.
    expect(change({ a: 1 }, { a: 1, b: 1 }, 1, 3)).toEqual([
      ['a', confirm, []],
      ['b', refuse, [1]],
    ]);
  });
});

describe('against a slow count', () => {
  let state = 20_261_229;
  const next = (limit: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
  const items = ['camera', 'lens'];
  const itemAt = (index: number) => items[index] ?? 'lens';

  function randomLine(id: string): DemandLine {
    if (next(3) === 0) {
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

  it('leaves no hour with more promised than is allowed, in 1,500 orders and changes', () => {
    const seen = new Set<string>();
    for (let run = 0; run < 1_500; run += 1) {
      const stock = new Map(
        items.map((item) => {
          const windows = Array.from({ length: next(4) }, (_, index): StockWindow => {
            const start = next(40);
            return {
              id: `w${index}`,
              kind: stockWindowKind.order,
              quantity: 1 + next(2),
              assetIds: [],
              start: start * hour,
              end: (start + 1 + next(20)) * hour,
            };
          });
          const buffers = { beforeMinutes: 60 * next(3), afterMinutes: 60 * next(3) };
          return [item, { stock: { owned: next(9), windows }, buffers }];
        }),
      );
      const periodOf = (start: number, length: number) => ({
        start: start * hour,
        end: (start + length) * hour,
      });
      const rental = periodOf(next(30), 1 + next(24));
      const lines = ['x', 'y', 'z'].slice(0, 1 + next(3)).map(randomLine);
      // A new order, or a change of the lines, of the days, or of both.
      const isNew = next(3) === 0;
      const rentalBefore = next(2) === 0 ? rental : periodOf(next(30), 1 + next(24));
      const linesBefore = isNew
        ? []
        : ['x', 'y', 'z']
            .slice(0, 1 + next(3))
            .map((id) => lines.find((line) => line.id === id && next(2) === 0) ?? randomLine(id));
      const policy = next(2) === 0 ? prevent : allowWithWarning;
      const shortageLimits = new Map(
        items.flatMap((item): [string, number][] => (next(2) === 0 ? [] : [[item, next(4)]])),
      );
      const decisions = decideLines({
        lines,
        answers: availabilityOfLines(lines, stock, rental),
        answersBefore: availabilityOfLines(linesBefore, stock, rentalBefore),
        policy,
        shortageLimits,
      });

      /** How short an item is in its worst hour with these units on the table. Below zero: spare. */
      const shortWith = (units: number, item: string, period: RentalPeriod) => {
        const known = stock.get(item);
        const free: number[] = [];
        if (known) {
          const { start, end } = blockedWindow(period, known.buffers);
          for (let instant = start; instant < end; instant += hour) {
            const taken = known.stock.windows
              .filter((w) => w.start <= instant && instant < w.end)
              .reduce((sum, w) => sum + w.quantity, units);
            free.push(known.stock.owned - taken);
          }
        }
        return -Math.min(...free);
      };
      const now = layOut(lines);
      const then = layOut(linesBefore);
      const label = `run ${run}`;
      expect(
        decisions.map(({ lineId }) => lineId),
        label,
      ).toEqual(lines.map(({ id }) => id));
      for (const { lineId, decision, accessories } of decisions) {
        for (const isSpare of [false, true]) {
          const verdicts = new Map<string, string>();
          for (const item of items) {
            const same = (unit: Unit) => (other: Unit) =>
              other.item === unit.item &&
              other.line === unit.line &&
              other.isSpare === unit.isSpare;
            const own = same({ item, line: lineId, isSpare });
            if (!now.some(own)) {
              continue;
            }
            const table = now.filter((unit) => unit.item === item && (isSpare || !unit.isSpare));
            // A line that needs no more than before is looked at without what others need more.
            const isLarger = now.filter(own).length > then.filter(own).length;
            const old = [...then];
            const counted = isLarger
              ? table
              : table.filter((unit) => {
                  const index = old.findIndex(same(unit));
                  return index >= 0 && old.splice(index, 1).length === 1;
                });
            const short = shortWith(counted.length, item, rental);
            const allUnitsBefore = then.filter((unit) => unit.item === item).length;
            const shortBefore =
              allUnitsBefore === 0 ? 0 : shortWith(allUnitsBefore, item, rentalBefore);
            const noLimit = policy === allowWithWarning ? Number.POSITIVE_INFINITY : 0;
            const allowed = shortageLimits.get(item) ?? noLimit;
            let verdict: string = refuse;
            if (short <= 0) {
              verdict = confirm;
            } else if (short <= allowed || short <= shortBefore) {
              verdict = confirmWithShortage;
            }
            verdicts.set(item, verdict);
            seen.add(`${verdict} ${isSpare} ${isNew} ${isLarger}`);
          }
          if (isSpare) {
            const given = accessories.map((a): [string, string] => [a.itemId, a.decision]);
            expect(new Map(given), label).toEqual(verdicts);
          } else {
            const all = [...verdicts.values()];
            const worst = [refuse, confirmWithShortage].find((v) => all.includes(v)) ?? confirm;
            expect(decision, label).toBe(worst);
          }
        }
      }
      // An order that is confirmed without a shortage fits, once it is one of the windows.
      if (isNew && decisions.every(({ decision }) => decision === confirm)) {
        for (const [item, { stock: known, buffers }] of stock) {
          const quantity = now.filter((unit) => unit.item === item && !unit.isSpare).length;
          if (quantity > 0) {
            const entered = blockedWindow(rental, buffers);
            const order = { ...entered, id: 'new', kind: stockWindowKind.order, assetIds: [] };
            const windows = [...known.windows, { ...order, quantity }];
            const steps = stockSteps({ owned: known.owned, windows }, entered);
            expect(Math.min(...steps.map(({ free }) => free)), label).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
    // All decisions, for lines and accessories, for orders and changes.
    expect(seen.size).toBe(18);
  });
});
