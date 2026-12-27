import { describe, expect, it } from 'vitest';
import { type StockWindow, stockWindowKind } from './availability.ts';
import {
  accessoryKind,
  availabilityOfKit,
  availabilityOfLines,
  type DemandLine,
  demandOf,
} from './demand.ts';
import type { Buffers, RentalPeriod } from './rental-period.ts';

const hour = 3_600_000;
const noBuffers = { beforeMinutes: 0, afterMinutes: 0 };
const rental = { start: 0, end: 48 * hour };

function hours(start: number, end: number): RentalPeriod {
  return { start: start * hour, end: end * hour };
}

function windowOf(id: string, kind: StockWindow['kind'], quantity: number, period: RentalPeriod) {
  return { id, kind, quantity, assetIds: [], ...period };
}

/** The stock of each item: how many the house has, what happens to them, and the buffers. */
function stocksOf(
  items: Record<
    string,
    [owned: number | string[], windows?: readonly StockWindow[], buffers?: Buffers]
  >,
) {
  return new Map(
    Object.entries(items).map(([itemId, [owned, windows = [], buffers = noBuffers]]) => [
      itemId,
      { stock: { owned, windows }, buffers },
    ]),
  );
}

function loose(itemId: string, quantity: number): DemandLine {
  return { id: `loose ${itemId}`, quantity, itemId, accessories: [] };
}

/** The virtual kit of doc 02: 1 camera and 3 lenses. */
const kit = [
  { itemId: 'camera', quantityPerKit: 1 },
  { itemId: 'lens', quantityPerKit: 3 },
];

describe('virtual kits (the worked examples of doc 02)', () => {
  const stocks = stocksOf({ camera: [4], lens: [7], light: [4] });

  it('are limited by the scarcest component', () => {
    const answer = availabilityOfKit(kit, [], stocks, rental);
    expect(answer.available).toBe(2);
    expect(answer.scarcest.map(({ itemId }) => itemId)).toEqual(['lens']);
  });

  it('count together with the loose lines of the order', () => {
    const lines = [{ id: 'kits', quantity: 2, components: kit }, loose('lens', 3)];
    expect(availabilityOfLines(lines, stocks, rental)).toMatchObject([
      { itemId: 'camera', quantity: 2, lineIds: ['kits'], availability: { available: 4 } },
      {
        itemId: 'lens',
        quantity: 9,
        lineIds: ['kits', 'loose lens'],
        availability: { available: 7 },
      },
    ]);
    // Beside the three loose lenses, there is room for one kit and not for two.
    expect(availabilityOfKit(kit, [loose('lens', 3)], stocks, rental).available).toBe(1);
    expect(availabilityOfKit(kit, [loose('lens', 8)], stocks, rental).available).toBe(0);
  });

  it('share a component with another kit of the order', () => {
    const other = [
      { itemId: 'light', quantityPerKit: 2 },
      { itemId: 'lens', quantityPerKit: 1 },
    ];
    const lines = [
      { id: 'first', quantity: 1, components: kit },
      { id: 'second', quantity: 2, components: other },
    ];
    expect(demandOf(lines)).toEqual([
      { itemId: 'camera', quantity: 1, lineIds: ['first'] },
      { itemId: 'lens', quantity: 5, lineIds: ['first', 'second'] },
      { itemId: 'light', quantity: 4, lineIds: ['second'] },
    ]);
  });

  it('need what was put in the place of a component, and not the component', () => {
    const swapped = [
      { itemId: 'camera', quantityPerKit: 1 },
      { itemId: 'zoom', quantityPerKit: 1 },
    ];
    expect(demandOf([{ id: 'kit', quantity: 2, components: swapped }])).toMatchObject([
      { itemId: 'camera', quantity: 2 },
      { itemId: 'zoom', quantity: 2 },
    ]);
  });

  it('say which component is short, when and why', () => {
    const booked = windowOf('booked', stockWindowKind.order, 3, hours(10, 20));
    const answer = availabilityOfKit(
      kit,
      [],
      stocksOf({ camera: [4, [booked]], lens: [9] }),
      rental,
    );
    expect(answer).toMatchObject({
      available: 1,
      scarcest: [
        { itemId: 'camera', availability: { lowest: [{ ...hours(10, 20), causes: [booked] }] } },
      ],
    });
  });

  it('name every component that is equally scarce, and are never below zero', () => {
    const lost = windowOf('promised', stockWindowKind.order, 2, rental);
    const answer = availabilityOfKit(kit, [], stocksOf({ camera: [1, [lost]], lens: [2] }), rental);
    expect(answer.available).toBe(0);
    expect(answer.scarcest.map(({ itemId }) => itemId)).toEqual(['camera', 'lens']);
  });

  it('use the buffers of each component', () => {
    const next = [windowOf('next', stockWindowKind.order, 1, hours(50, 60))];
    const cleaning = { beforeMinutes: 0, afterMinutes: 240 };
    const answer = availabilityOfKit(
      [
        { itemId: 'camera', quantityPerKit: 1 },
        { itemId: 'lens', quantityPerKit: 1 },
      ],
      [],
      stocksOf({ camera: [1, next], lens: [1, next, cleaning] }),
      rental,
    );
    expect(answer.available).toBe(0);
    expect(answer.scarcest.map(({ itemId }) => itemId)).toEqual(['lens']);
  });

  it('count a component that is listed twice with the sum', () => {
    const twice = [
      { itemId: 'lens', quantityPerKit: 2 },
      { itemId: 'lens', quantityPerKit: 2 },
    ];
    expect(availabilityOfKit(twice, [], stocks, rental).available).toBe(1);
  });

  it('have at least one component', () => {
    expect(() => availabilityOfKit([], [], stocks, rental)).toThrow(RangeError);
  });
});

describe('fixed kits', () => {
  it('have a stock of their own, and take their contents out of that of the models', () => {
    const inKit = {
      ...windowOf('case 1', stockWindowKind.inFixedKit, 2, {
        start: 0,
        end: Number.POSITIVE_INFINITY,
      }),
      assetIds: ['lens 1', 'lens 2'],
    };
    const stocks = stocksOf({
      'case 1': [['case 1']],
      lens: [['lens 1', 'lens 2', 'lens 3'], [inKit]],
    });
    expect(
      availabilityOfLines([loose('case 1', 1), loose('lens', 1)], stocks, rental),
    ).toMatchObject([
      { itemId: 'case 1', quantity: 1, availability: { available: 1, freeAssets: ['case 1'] } },
      { itemId: 'lens', quantity: 1, availability: { available: 1, freeAssets: ['lens 3'] } },
    ]);
  });
});

describe('accessories', () => {
  const { mandatory, default: preset, optional } = accessoryKind;

  /** The units of the accessory that a line of two cameras needs, with two for each camera by the rule. */
  function unitsFor(
    kind: (typeof accessoryKind)[keyof typeof accessoryKind],
    chosen: number | null,
  ) {
    const [, accessory] = demandOf([
      {
        id: 'cameras',
        quantity: 2,
        itemId: 'camera',
        accessories: [{ itemId: 'battery', kind, quantityPerUnit: 2, chosen }],
      },
    ]);
    return accessory?.quantity ?? 0;
  }

  it.each([
    ['mandatory, nobody chose', mandatory, null, 4],
    ['mandatory, fewer asked for', mandatory, 1, 4],
    ['mandatory, removed', mandatory, 0, 4],
    ['mandatory, more asked for', mandatory, 6, 6],
    ['default, nobody chose', preset, null, 4],
    ['default, fewer asked for', preset, 1, 1],
    ['default, removed', preset, 0, 0],
    ['optional, nobody chose', optional, null, 0],
    ['optional, one asked for', optional, 1, 1],
    ['optional, removed', optional, 0, 0],
    ['optional, more asked for', optional, 3, 3],
  ])('%s', (_case, kind, chosen, units) => {
    expect(unitsFor(kind, chosen)).toBe(units);
  });

  it('count together with the same model in another line', () => {
    const cameras = {
      id: 'cameras',
      quantity: 2,
      itemId: 'camera',
      accessories: [{ itemId: 'battery', kind: mandatory, quantityPerUnit: 2, chosen: null }],
    };
    expect(demandOf([cameras, loose('battery', 3)])).toEqual([
      { itemId: 'camera', quantity: 2, lineIds: ['cameras'] },
      { itemId: 'battery', quantity: 7, lineIds: ['cameras', 'loose battery'] },
    ]);
  });
});

it('needs the stock of every item', () => {
  expect(() => availabilityOfLines([loose('lens', 1)], stocksOf({}), rental)).toThrow('lens');
});

describe('against a slow count', () => {
  /** The MINSTD generator: whole numbers below `limit` that are the same on every run. */
  let state = 20_261_228;
  const next = (limit: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
  const items = ['a', 'b', 'c', 'd'];
  const kinds = Object.values(accessoryKind);
  const itemAt = (index: number) => items[index] ?? 'a';

  function randomLine(id: string): DemandLine {
    const quantity = 1 + next(3);
    if (next(2) === 0) {
      return { id, quantity, components: randomComponents() };
    }
    const accessories = Array.from({ length: next(3) }, () => ({
      itemId: itemAt(next(4)),
      kind: kinds[next(3)] ?? 'optional',
      quantityPerUnit: 1 + next(2),
      chosen: next(2) === 0 ? null : next(5),
    }));
    return { id, quantity, itemId: itemAt(next(4)), accessories };
  }

  function randomComponents() {
    return Array.from({ length: 1 + next(3) }, () => ({
      itemId: itemAt(next(4)),
      quantityPerKit: 1 + next(2),
    }));
  }

  /** Every single unit that a line needs, laid out on a table one after the other. */
  function layOut(line: DemandLine): string[] {
    const table: string[] = [];
    const put = (itemId: string, count: number) => {
      for (let index = 0; index < count; index += 1) {
        table.push(itemId);
      }
    };
    for (let unit = 0; unit < line.quantity; unit += 1) {
      if ('components' in line) {
        for (const { itemId, quantityPerKit } of line.components) {
          put(itemId, quantityPerKit);
        }
      } else {
        put(line.itemId, 1);
      }
    }
    for (const { itemId, kind, quantityPerUnit, chosen } of 'components' in line
      ? []
      : line.accessories) {
      const rule = quantityPerUnit * line.quantity;
      if (kind === 'mandatory') {
        put(itemId, rule);
        put(itemId, (chosen ?? 0) - rule);
      } else {
        put(itemId, chosen ?? (kind === 'default' ? rule : 0));
      }
    }
    return table;
  }

  it('gives the same demand, and as many kits as fit when one is added at a time, in 500 cases', () => {
    for (let run = 0; run < 500; run += 1) {
      const lines = Array.from({ length: next(4) }, (_, index) => randomLine(`line ${index}`));
      const table = lines.flatMap(layOut);
      const demand = Object.fromEntries(demandOf(lines).map((d) => [d.itemId, d]));
      for (const item of items) {
        const lineIds = lines.filter((line) => layOut(line).includes(item)).map(({ id }) => id);
        const quantity = table.filter((unit) => unit === item).length;
        expect(demand[item], `run ${run}`).toEqual(
          quantity > 0 ? { itemId: item, quantity, lineIds } : undefined,
        );
      }

      const stock = items.map((item) => ({
        item,
        owned: next(20),
        windows: Array.from({ length: next(4) }, (_, index) => {
          const start = next(40);
          return windowOf(`w${index}`, 'order', 1 + next(3), hours(start, start + next(20)));
        }),
      }));
      const stocks = stocksOf(
        Object.fromEntries(stock.map(({ item, owned, windows }) => [item, [owned, windows]])),
      );
      const components = randomComponents();
      /** Whether all units on the table are there in each hour of the rental. */
      const fits = (units: string[]) =>
        Array.from({ length: 48 }, (_, h) => h * hour).every((instant) =>
          stock.every(({ item, owned, windows }) => {
            const away = windows
              .filter((w) => w.start <= instant && instant < w.end)
              .reduce((sum, w) => sum + w.quantity, 0);
            const needed = units.filter((unit) => unit === item).length;
            return needed === 0 || needed <= owned - away;
          }),
        );
      // Only the items of the kit decide, whether the rest of the order fits or not.
      const inKit = new Set(components.map(({ itemId }) => itemId));
      const others = table.filter((unit) => inKit.has(unit));
      let kits = 0;
      while (fits([...others, ...layOut({ id: 'kit', quantity: kits + 1, components })])) {
        kits += 1;
      }
      expect(availabilityOfKit(components, lines, stocks, rental).available, `run ${run}`).toBe(
        kits,
      );
    }
  });
});
