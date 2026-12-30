import { describe, expect, it } from 'vitest';
import { type StockWindow, stockWindowKind } from './availability.ts';
import {
  accessoryKind,
  availabilityOfKit,
  availabilityOfLines,
  type DemandLine,
  demandOf,
  missingAccessories,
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

/** What a line cannot do without. */
function need(lineId: string, quantity: number) {
  return { lineId, isRemovable: false, quantity };
}

function loose(itemId: string, quantity: number) {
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
      { itemId: 'camera', quantity: 2, needs: [need('kits', 2)], availability: { available: 4 } },
      {
        itemId: 'lens',
        quantity: 9,
        needs: [need('kits', 6), need('loose lens', 3)],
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
      { itemId: 'camera', quantity: 1, needs: [need('first', 1)] },
      { itemId: 'lens', quantity: 5, needs: [need('first', 3), need('second', 2)] },
      { itemId: 'light', quantity: 4, needs: [need('second', 4)] },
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

  it('use the buffer before a rental of each component too', () => {
    const last = [windowOf('last', stockWindowKind.order, 1, hours(-10, -2))];
    const charging = { beforeMinutes: 240, afterMinutes: 0 };
    const kitOf = (buffers: Buffers) =>
      availabilityOfKit(
        [{ itemId: 'battery', quantityPerKit: 1 }],
        [],
        stocksOf({ battery: [1, last, buffers] }),
        rental,
      ).available;
    expect(kitOf(charging)).toBe(0);
    expect(kitOf({ ...charging, beforeMinutes: 120 })).toBe(1);
  });

  it('count the units of a component, whichever they are, although one may have to be changed', () => {
    const visits = [
      windowOf('first supplier', stockWindowKind.subRental, 1, hours(-1, 24)),
      windowOf('second supplier', stockWindowKind.subRental, 1, hours(24, 50)),
    ];
    const answer = availabilityOfKit(
      [{ itemId: 'lens', quantityPerKit: 1 }],
      [],
      stocksOf({ lens: [1, visits] }),
      rental,
    );
    expect(answer.available).toBe(2);
    expect(answer.scarcest[0]?.availability.freeThroughout).toBe(1);
  });

  it('say how many can keep all their units, also when the scarcest component stays', () => {
    const lenses = [
      windowOf('first supplier', stockWindowKind.subRental, 2, hours(-1, 24)),
      windowOf('second supplier', stockWindowKind.subRental, 2, hours(24, 50)),
    ];
    const both = [
      { itemId: 'camera', quantityPerKit: 1 },
      { itemId: 'lens', quantityPerKit: 1 },
    ];
    const answerWith = (ownLenses: number, otherLines: DemandLine[] = []) => {
      const stocks = stocksOf({ camera: [1], lens: [ownLenses, lenses] });
      const answer = availabilityOfKit(both, otherLines, stocks, rental);
      return { ...answer, scarcest: answer.scarcest.map(({ itemId }) => itemId) };
    };
    const one = { available: 1, scarcest: ['camera'] };
    expect(answerWith(0)).toEqual({ ...one, availableThroughout: 0 });
    // With a lens of the house, the kit can keep it, unless another line of the order has it.
    expect(answerWith(1)).toEqual({ ...one, availableThroughout: 1 });
    expect(answerWith(1, [loose('lens', 1)])).toEqual({ ...one, availableThroughout: 0 });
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
    const empty = { id: 'empty', quantity: 1, components: [] };
    expect(() => demandOf([loose('lens', 1), empty])).toThrow(RangeError);
    expect(() => availabilityOfKit(kit, [empty], stocks, rental)).toThrow(RangeError);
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
    ['default, more asked for', preset, 6, 6],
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
      { itemId: 'camera', quantity: 2, needs: [need('cameras', 2)] },
      { itemId: 'battery', quantity: 7, needs: [need('cameras', 4), need('loose battery', 3)] },
    ]);
  });

  it('are told apart by whether the line is good without them', () => {
    const battery = { itemId: 'battery', quantityPerUnit: 1, chosen: null };
    const line = {
      id: 'batteries',
      quantity: 2,
      itemId: 'battery',
      accessories: [
        { ...battery, kind: preset },
        { ...battery, kind: mandatory },
        { ...battery, kind: optional, chosen: 3 },
      ],
    };
    expect(demandOf([line])).toEqual([
      {
        itemId: 'battery',
        quantity: 9,
        needs: [need('batteries', 4), { ...need('batteries', 5), isRemovable: true }],
      },
    ]);
  });
});

describe('quantities that make no sense', () => {
  const battery = { itemId: 'battery', kind: accessoryKind.mandatory, quantityPerUnit: 1 };

  it.each([Number.NaN, -1, 0, 0.5, 1.5, Number.POSITIVE_INFINITY])('refuses %d units', (units) => {
    expect(() => demandOf([loose('lens', units)])).toThrow(RangeError);
    expect(() => demandOf([{ id: 'kits', quantity: units, components: kit }])).toThrow(RangeError);
    const components = [...kit, { itemId: 'light', quantityPerKit: units }];
    expect(() => demandOf([{ id: 'kits', quantity: 1, components }])).toThrow(RangeError);
    expect(() => availabilityOfKit(components, [], stocksOf({}), rental)).toThrow(/of light$/);
    const byRule = [{ ...battery, quantityPerUnit: units, chosen: null }];
    expect(() => demandOf([{ ...loose('camera', 1), accessories: byRule }])).toThrow(RangeError);
    const rules = new Map([['camera', [{ itemId: 'battery', quantityPerUnit: units }]]]);
    expect(() => missingAccessories(loose('camera', 1), rules)).toThrow(RangeError);
  });

  it.each([Number.NaN, -1, 1.5])('refuses a choice of %d accessories', (chosen) => {
    const line = { ...loose('camera', 1), accessories: [{ ...battery, chosen }] };
    expect(() => demandOf([line])).toThrow(RangeError);
  });
});

describe('missingAccessories', () => {
  const rules = new Map([
    ['zoom', [{ itemId: 'support', quantityPerUnit: 1 }]],
    [
      'camera',
      [
        { itemId: 'battery', quantityPerUnit: 2 },
        { itemId: 'support', quantityPerUnit: 1 },
      ],
    ],
  ]);

  it('lists what a component needs that was swapped in', () => {
    const contents = [
      { itemId: 'camera', quantityPerKit: 1 },
      { itemId: 'battery', quantityPerKit: 2 },
      { itemId: 'support', quantityPerKit: 1 },
    ];
    const before = { id: 'kits', quantity: 2, components: contents };
    expect(missingAccessories(before, rules)).toEqual([]);
    const swapped = { ...before, components: [...contents, { itemId: 'zoom', quantityPerKit: 1 }] };
    expect(missingAccessories(swapped, rules)).toEqual([
      { itemId: 'support', missing: 2, parentIds: ['camera', 'zoom'] },
    ]);
  });

  it('goes one level down from what is rented: a component of a kit, and not an accessory', () => {
    const chain = new Map([
      ['camera', [{ itemId: 'battery', quantityPerUnit: 1 }]],
      ['battery', [{ itemId: 'charger', quantityPerUnit: 1 }]],
    ]);
    const battery = { itemId: 'battery', kind: accessoryKind.mandatory, quantityPerUnit: 1 };
    const line = { ...loose('camera', 1), accessories: [{ ...battery, chosen: null }] };
    expect(missingAccessories(line, chain)).toEqual([]);
    expect(demandOf([line]).map(({ itemId }) => itemId)).toEqual(['camera', 'battery']);
    const components = [
      { itemId: 'camera', quantityPerKit: 1 },
      { itemId: 'battery', quantityPerKit: 1 },
    ];
    expect(missingAccessories({ id: 'kits', quantity: 2, components }, chain)).toEqual([
      { itemId: 'charger', missing: 2, parentIds: ['battery'] },
    ]);
  });

  it('lists what a model needs that its line does not have', () => {
    const line = (accessories: Extract<DemandLine, { itemId: string }>['accessories']) => ({
      id: 'cameras',
      quantity: 3,
      itemId: 'camera',
      accessories,
    });
    const battery = { itemId: 'battery', quantityPerUnit: 2, chosen: null };
    const support = { itemId: 'support', kind: accessoryKind.mandatory, quantityPerUnit: 1 };
    expect(missingAccessories(line([]), rules)).toEqual([
      { itemId: 'battery', missing: 6, parentIds: ['camera'] },
      { itemId: 'support', missing: 3, parentIds: ['camera'] },
    ]);
    const mandatory = { ...battery, kind: accessoryKind.mandatory };
    expect(missingAccessories(line([mandatory, { ...support, chosen: null }]), rules)).toEqual([]);
    // The line is from a time when the accessory was not mandatory, and somebody took fewer.
    const fewer = { ...battery, kind: accessoryKind.default, chosen: 4 };
    expect(missingAccessories(line([fewer, { ...support, chosen: 5 }]), rules)).toEqual([
      { itemId: 'battery', missing: 2, parentIds: ['camera'] },
    ]);
  });

  it('does not take the rented model for its own accessory, and needs nothing without a rule', () => {
    const own = new Map([['light', [{ itemId: 'light', quantityPerUnit: 1 }]]]);
    expect(missingAccessories(loose('light', 2), own)).toEqual([
      { itemId: 'light', missing: 2, parentIds: ['light'] },
    ]);
    expect(missingAccessories(loose('tripod', 2), rules)).toEqual([]);
  });
});

it('needs the stock of every item', () => {
  expect(() => availabilityOfLines([loose('lens', 1)], stocksOf({}), rental)).toThrow('lens');
});

it('refuses two lines with the same id', () => {
  const lines = [loose('lens', 1), { ...loose('camera', 1), id: 'loose lens' }];
  expect(() => demandOf(lines)).toThrow(RangeError);
  const stocks = stocksOf({ lens: [1], camera: [1] });
  expect(() => availabilityOfLines(lines, stocks, rental)).toThrow(RangeError);
  expect(() => availabilityOfKit(kit, lines, stocks, rental)).toThrow(RangeError);
  const before = { lines, rental, handedOver: new Map() };
  expect(() => availabilityOfLines([loose('lens', 1)], stocks, rental, before)).toThrow(RangeError);
});

describe('the lines of an order that changes', () => {
  const order = (id: string, start: number, end: number) =>
    windowOf(id, stockWindowKind.order, 1, hours(start, end));
  const windows = [order('early', 0, 10), order('late', 30, 40), order('last', 32, 34)];
  const buffers = { beforeMinutes: 60, afterMinutes: 120 };
  const stocks = stocksOf({ lens: [2, windows, buffers], camera: [1] });
  /** What is free at the moments that are new to the order. */
  const outside = (before: RentalPeriod, now: RentalPeriod) =>
    availabilityOfLines([loose('lens', 1)], stocks, now, {
      lines: [loose('lens', 3), loose('tripod', 1)],
      rental: before,
      handedOver: new Map(),
    })[0]?.before?.availableOutside;

  it('have what they needed before beside what they need now', () => {
    const lines = [loose('lens', 1), loose('camera', 1)];
    const before = { lines: [loose('lens', 3)], rental: hours(12, 20), handedOver: new Map() };
    expect(availabilityOfLines(lines, stocks, hours(12, 20), before)).toMatchObject([
      {
        itemId: 'lens',
        quantity: 1,
        before: { quantity: 3, needs: [need('loose lens', 3)], availableOutside: Infinity },
      },
      { itemId: 'camera', before: null },
    ]);
    expect(availabilityOfLines(lines, stocks, hours(12, 20))).toMatchObject([
      { before: null },
      { before: null },
    ]);
  });

  it('are refused with a rental before that ends before it starts, whatever they needed then', () => {
    const lines = [loose('lens', 1)];
    for (const wrong of [hours(20, 12), hours(12, 12), hours(12, Number.NaN)]) {
      for (const linesBefore of [lines, [loose('camera', 1)], []]) {
        const before = { lines: linesBefore, rental: wrong, handedOver: new Map() };
        expect(() => availabilityOfLines(lines, stocks, hours(12, 20), before)).toThrow(RangeError);
      }
    }
  });

  it('have an answer for very many windows', () => {
    const many = Array.from({ length: 75_000 }, (_, index) =>
      order(`w${index}`, index, index + 0.5),
    );
    const both = windowOf('both', stockWindowKind.order, 2, hours(-5, -4));
    const lines = [loose('lens', 1)];
    const [answer] = availabilityOfLines(
      lines,
      stocksOf({ lens: [2, [...many, both]] }),
      hours(-10, 75_000),
      { lines, rental: hours(-30, -20), handedOver: new Map() },
    );
    expect(answer?.before?.availableOutside).toBe(0);
  });

  it('keep what their customer has got, item by item, and it is no reason for a shortage', () => {
    const lines = [loose('lens', 2), loose('camera', 1)];
    const rental = hours(12, 20);
    const broken = { assetIds: ['L1'], end: Number.POSITIVE_INFINITY };
    const repair = { ...windowOf('repair', stockWindowKind.repair, 1, hours(0, 1)), ...broken };
    const named = { stock: { owned: ['L1'], windows: [repair] }, buffers: noBuffers };
    const noCamera = { stock: { owned: [], windows: [] }, buffers: noBuffers };
    const both = new Map([
      ['lens', named],
      ['camera', noCamera],
    ]);
    const answers = (handedOver: string[]) =>
      availabilityOfLines(lines, both, rental, {
        ...{ lines, rental },
        handedOver: new Map([['lens', handedOver]]),
      }).map(({ availability }) => [
        availability.available,
        availability.lowest.flatMap(({ causes }) => causes.map(({ id }) => id)),
      ]);
    expect(answers(['L1'])).toEqual([
      [1, []],
      [0, []],
    ]);
    expect(answers([])).toEqual([
      [0, ['repair']],
      [0, []],
    ]);
  });

  it('know the lowest number free at the moments that are new, with the buffers', () => {
    expect(outside(hours(12, 20), hours(13, 19))).toBe(Number.POSITIVE_INFINITY);
    // After it: the buffer of two hours ends at 30, when the next booking starts, or an hour later.
    expect(outside(hours(12, 20), hours(12, 28))).toBe(2);
    expect(outside(hours(12, 20), hours(12, 29))).toBe(1);
    expect(outside(hours(12, 20), hours(12, 33))).toBe(0);
    // Before it: the buffer of an hour starts at 10, when the last booking ends, or an hour earlier.
    expect(outside(hours(12, 20), hours(11, 20))).toBe(2);
    expect(outside(hours(12, 20), hours(10, 20))).toBe(1);
    // On both sides, and somewhere else.
    expect(outside(hours(12, 20), hours(5, 33))).toBe(0);
    expect(outside(hours(12, 20), hours(33, 35))).toBe(0);
    expect(outside(hours(33, 35), hours(12, 20))).toBe(2);
    expect(outside(hours(33, 35), hours(5, 20))).toBe(1);
    // What lies between the two is no matter.
    expect(outside(hours(12, 20), hours(43, 45))).toBe(2);
    expect(outside(hours(43, 45), hours(12, 20))).toBe(2);
    // What was short before says nothing: the busy hours are those of the order as it was.
    expect(outside(hours(31, 36), hours(25, 36))).toBe(2);
  });
});

/** The † readings of doc 02 that somebody could take for a mistake, each with its example. */
describe('readings that the owner has still to confirm', () => {
  const { mandatory, default: preset, optional } = accessoryKind;
  const battery = { itemId: 'battery', quantityPerUnit: 2 };
  const rules = new Map([['camera', [battery]]]);
  const cameraOnly = [{ itemId: 'camera', quantityPerKit: 1 }];

  it('the number of kits does not know the accessories that a component must have', () => {
    const stocks = stocksOf({ camera: [4], battery: [2] });
    expect(availabilityOfKit(cameraOnly, [], stocks, rental).available).toBe(4);
    const line = { id: 'kits', quantity: 4, components: cameraOnly };
    expect(demandOf([line]).map(({ itemId }) => itemId)).toEqual(['camera']);
    expect(missingAccessories(line, rules)).toEqual([
      { itemId: 'battery', missing: 8, parentIds: ['camera'] },
    ]);
  });

  it('nothing is missing in a fixed kit, whatever its parts need', () => {
    expect(missingAccessories(loose('case 1', 1), rules)).toEqual([]);
  });

  it('a fixed kit is for rent until the repair of its part is passed for the kit too', () => {
    const inKit = { ...windowOf('case 1', stockWindowKind.inFixedKit, 1, rental), assetIds: ['a'] };
    const repairOf = (assetId: string) => ({
      ...windowOf(`repair of ${assetId}`, stockWindowKind.repair, 1, rental),
      assetIds: [assetId],
    });
    const casesWith = (windows: StockWindow[]) => {
      const stocks = stocksOf({
        'case 1': [['case 1'], windows],
        camera: [
          ['a', 'b'],
          [inKit, repairOf('a')],
        ],
      });
      const lines = [loose('case 1', 1), loose('camera', 1)];
      return availabilityOfLines(lines, stocks, rental).map((item) => item.availability.available);
    };
    expect(casesWith([])).toEqual([1, 1]);
    expect(casesWith([repairOf('case 1')])).toEqual([0, 1]);
  });

  it('what somebody chose stays when the line grows', () => {
    const batteriesFor = (kind: 'mandatory' | 'default', quantity: number, chosen: number | null) =>
      demandOf([
        { id: 'cameras', quantity, itemId: 'camera', accessories: [{ ...battery, kind, chosen }] },
      ])[1]?.quantity;
    expect([batteriesFor(preset, 2, 4), batteriesFor(preset, 4, 4)]).toEqual([4, 4]);
    expect(batteriesFor(preset, 4, null)).toBe(8);
    expect(batteriesFor(mandatory, 4, 4)).toBe(8);
  });

  it('an accessory of another line takes units from the kits, also one that can be removed', () => {
    const stocks = stocksOf({ camera: [4], lens: [7], light: [4] });
    const lightWith = (kind: 'default' | 'optional', chosen: number) => ({
      ...loose('light', 1),
      accessories: [{ itemId: 'lens', kind, quantityPerUnit: 2, chosen }],
    });
    const kitsBeside = (line: DemandLine) =>
      availabilityOfKit(kit, [line], stocks, rental).available;
    expect([preset, optional].map((kind) => kitsBeside(lightWith(kind, 2)))).toEqual([1, 1]);
    expect(kitsBeside(lightWith(preset, 0))).toBe(2);
  });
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

  /** One thing on a table. A part is rented itself, and the other things only go with one. */
  interface Thing {
    readonly itemId: string;
    readonly lineId: string;
    readonly isPart: boolean;
    readonly isRemovable: boolean;
  }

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
  function layOut(line: DemandLine): Thing[] {
    const table: Thing[] = [];
    const put = (itemId: string, count: number, isPart: boolean, isRemovable = false) => {
      for (let index = 0; index < count; index += 1) {
        table.push({ itemId, lineId: line.id, isPart, isRemovable });
      }
    };
    for (let unit = 0; unit < line.quantity; unit += 1) {
      if ('components' in line) {
        for (const { itemId, quantityPerKit } of line.components) {
          put(itemId, quantityPerKit, true);
        }
      } else {
        put(line.itemId, 1, true);
      }
    }
    for (const { itemId, kind, quantityPerUnit, chosen } of 'components' in line
      ? []
      : line.accessories) {
      const rule = quantityPerUnit * line.quantity;
      if (kind === 'mandatory') {
        put(itemId, rule, false);
        put(itemId, (chosen ?? 0) - rule, false);
      } else {
        put(itemId, chosen ?? (kind === 'default' ? rule : 0), false, true);
      }
    }
    return table;
  }

  function randomLines() {
    return Array.from({ length: next(4) }, (_, index) => randomLine(`line ${index}`));
  }

  it('gives the same demand, line by line, and what can be removed, in 1,000 cases', () => {
    for (let run = 0; run < 1_000; run += 1) {
      const lines = randomLines();
      const table = lines.flatMap(layOut);
      const demand = demandOf(lines);
      expect(demand.map(({ itemId }) => itemId).toSorted(), `run ${run}`).toEqual(
        items.filter((item) => table.some(({ itemId }) => itemId === item)),
      );
      for (const { itemId, quantity, needs } of demand) {
        const units = table.filter((thing) => thing.itemId === itemId);
        expect(quantity, `run ${run}`).toBe(units.length);
        const expected = lines.flatMap(({ id: lineId }) =>
          [false, true].flatMap((isRemovable) => {
            const some = units.filter(
              (thing) => thing.lineId === lineId && thing.isRemovable === isRemovable,
            );
            return some.length > 0 ? [{ lineId, isRemovable, quantity: some.length }] : [];
          }),
        );
        expect(needs, `run ${run}`).toHaveLength(expected.length);
        expect(needs, `run ${run}`).toEqual(expect.arrayContaining(expected));
      }
    }
  });

  it('lists the accessories that nobody finds on the table, in 1,000 cases', () => {
    let complete = 0;
    for (let run = 0; run < 1_000; run += 1) {
      // No model needs another unit of itself here. For a line with one model, that has an example above.
      const rules = new Map(
        items.map((item) => [
          item,
          items
            .filter((other) => other !== item && next(3) === 0)
            .map((itemId) => ({ itemId, quantityPerUnit: 1 + next(2) })),
        ]),
      );
      const line = randomLine('line');
      const table = layOut(line);
      // Each part takes what belongs to it from the table. In a kit, that can be a part too.
      const left = table.filter(({ isPart }) => 'components' in line || !isPart);
      const missing = new Map<string, number>();
      const parents = new Map<string, Set<string>>();
      for (const part of table.filter(({ isPart }) => isPart)) {
        for (const { itemId, quantityPerUnit } of rules.get(part.itemId) ?? []) {
          parents.set(itemId, (parents.get(itemId) ?? new Set()).add(part.itemId));
          for (let unit = 0; unit < quantityPerUnit; unit += 1) {
            const found = left.findIndex((thing) => thing.itemId === itemId);
            if (found >= 0) {
              left.splice(found, 1);
              continue;
            }
            missing.set(itemId, (missing.get(itemId) ?? 0) + 1);
          }
        }
      }
      const answer = missingAccessories(line, rules).map((some) => ({
        ...some,
        parentIds: some.parentIds.toSorted(),
      }));
      const expected = [...missing].map(([itemId, units]) => ({
        itemId,
        missing: units,
        parentIds: [...(parents.get(itemId) ?? [])].toSorted(),
      }));
      expect(answer, `run ${run}`).toHaveLength(expected.length);
      expect(answer, `run ${run}`).toEqual(expect.arrayContaining(expected));
      complete += expected.length === 0 ? 1 : 0;
    }
    expect(Math.min(complete, 1_000 - complete)).toBeGreaterThan(200);
  });

  /** A unit on a shelf, with the hours in which it is there. */
  interface Unit {
    readonly from: number;
    readonly until: number;
  }

  /** The house's own units, those of suppliers for some time, and what others have promised to them. */
  function randomShelf() {
    const [before, after] = [next(2) * next(5), next(2) * next(5)];
    const owned = next(15);
    const visits = Array.from({ length: next(4) }, () => {
      const start = next(50) - 8;
      const units = 1 + next(6);
      return { start, end: start + 1 + next(70), units };
    });
    const bookings = Array.from({ length: next(4) }, () => {
      const start = next(60) - 8;
      return { start, end: start + 1 + next(20), units: 1 + next(3) };
    });
    const units: Unit[] = [
      ...Array.from({ length: owned }, () => ({ from: -100, until: 200 })),
      ...visits.flatMap((visit) =>
        Array.from({ length: visit.units }, () => ({ from: visit.start, until: visit.end })),
      ),
    ];
    const windows = [
      ...visits.map((visit, index) =>
        windowOf(`v${index}`, 'sub_rental', visit.units, hours(visit.start, visit.end)),
      ),
      ...bookings.map((some, index) =>
        windowOf(`b${index}`, 'order', some.units, hours(some.start, some.end)),
      ),
    ];
    const buffers = { beforeMinutes: 60 * before, afterMinutes: 60 * after };
    /** The hours in which a rental of 48 hours needs its units, with the time to prepare and to clean. */
    const needed = Array.from({ length: 48 + before + after }, (_, index) => index - before);
    /** What is left on the shelf in each hour, after the others have got theirs one by one. */
    const leftOf = (from: readonly Unit[]) =>
      needed.map((instant) => {
        const isIn = ({ start, end }: { start: number; end: number }) =>
          start <= instant && instant < end;
        const shelf = from.filter((unit) => isIn({ start: unit.from, end: unit.until }));
        let owed = 0;
        for (const booking of bookings.filter(isIn)) {
          for (let unit = 0; unit < booking.units; unit += 1) {
            owed += shelf.pop() ? 0 : 1;
          }
        }
        return owed > 0 ? null : shelf.length;
      });
    const canGive = (count: number, left: readonly (number | null)[]) =>
      left.every((units) => units !== null && count <= units);
    const all = leftOf(units);
    /** Of those that are there in every hour. Nobody has to bring one back to get another one. */
    const staying = leftOf(
      units.filter((unit) => needed.every((h) => unit.from <= h && h < unit.until)),
    );
    return {
      records: [owned, windows, buffers] satisfies [number, StockWindow[], Buffers],
      has: (count: number) => canGive(count, all),
      hasThroughout: (count: number) => canGive(count, staying),
    };
  }

  it.each([20_261_229, 20_261_230, 20_261_231, 20_261_232])(
    'finds as many kits as fit, and as many that keep their units, in 2,000 cases from %d',
    (seed) => {
      state = seed;
      const seen = { none: 0, some: 0, changed: 0, notByTheScarcest: 0, several: 0 };
      for (let run = 0; run < 2_000; run += 1) {
        const lines = randomLines().slice(next(3));
        const others = lines.flatMap(layOut);
        const components = randomComponents();
        // Only the items of the kit decide, whether the rest of the order fits or not.
        const inKit = [...new Set(components.map(({ itemId }) => itemId))];
        const shelves = new Map(inKit.map((item) => [item, randomShelf()]));
        const stocks = stocksOf(
          Object.fromEntries([...shelves].map(([item, { records }]) => [item, records])),
        );
        const unitsOf = (item: string, kits: number) =>
          [...others, ...layOut({ id: 'kit', quantity: kits, components })].filter(
            ({ itemId }) => itemId === item,
          ).length;
        // One kit is added at a time, until the next does not fit.
        const addKits = (fits: (item: string, units: number) => boolean | undefined) => {
          let kits = 0;
          while (inKit.every((item) => fits(item, unitsOf(item, kits + 1)))) {
            kits += 1;
          }
          return { kits, stoppedBy: inKit.filter((item) => !fits(item, unitsOf(item, kits + 1))) };
        };
        const all = addKits((item, units) => shelves.get(item)?.has(units));
        const throughout = addKits((item, units) => shelves.get(item)?.hasThroughout(units));

        const answer = availabilityOfKit(components, lines, stocks, rental);
        expect(
          { ...answer, scarcest: answer.scarcest.map(({ itemId }) => itemId) },
          `run ${run}`,
        ).toEqual({
          available: all.kits,
          availableThroughout: throughout.kits,
          scarcest: all.stoppedBy,
        });
        seen.none += all.kits === 0 ? 1 : 0;
        seen.some += all.kits > 0 ? 1 : 0;
        seen.several += all.stoppedBy.length > 1 ? 1 : 0;
        seen.changed += throughout.kits < all.kits ? 1 : 0;
        const isSeen = throughout.stoppedBy.some((item) => all.stoppedBy.includes(item));
        seen.notByTheScarcest += throughout.kits < all.kits && !isSeen ? 1 : 0;
      }
      expect(Math.min(...Object.values(seen))).toBeGreaterThan(10);
    },
  );
});
