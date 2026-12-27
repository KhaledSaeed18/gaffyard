import { type Availability, availabilityFor, type Stock } from './availability.ts';
import type { Buffers, RentalPeriod } from './rental-period.ts';

/*
 * What the lines of an order need, and whether the stock has it (doc 02, section 4). An item is whatever
 * has a stock of its own: a model, or a fixed kit, which is an asset in its own right.
 */

export const accessoryKind = {
  /** Goes with its parent, and nobody can take less of it. */
  mandatory: 'mandatory',
  /** Filled in at first, and can be removed. */
  default: 'default',
  /** Only when somebody asks for it. */
  optional: 'optional',
} as const;

type AccessoryKind = (typeof accessoryKind)[keyof typeof accessoryKind];

interface Accessory {
  readonly itemId: string;
  readonly kind: AccessoryKind;
  /** For each unit of the parent. */
  readonly quantityPerUnit: number;
  /** For the whole line, 0 when it was removed, and `null` as long as nobody has chosen. */
  readonly chosen: number | null;
}

interface KitComponent {
  readonly itemId: string;
  readonly quantityPerKit: number;
}

/** A model, or a fixed kit, which has no accessories. */
interface ItemLine {
  readonly id: string;
  readonly quantity: number;
  readonly itemId: string;
  readonly accessories: readonly Accessory[];
}

/** A virtual kit with the contents that it has in this line, because they can be swapped. */
interface VirtualKitLine {
  readonly id: string;
  readonly quantity: number;
  readonly components: readonly KitComponent[];
}

export type DemandLine = ItemLine | VirtualKitLine;

interface ItemDemand {
  readonly itemId: string;
  readonly quantity: number;
  readonly lineIds: readonly string[];
}

/** What all lines need together, each item once, in the order in which the lines name them. */
export function demandOf(lines: readonly DemandLine[]): ItemDemand[] {
  const demand = new Map<string, { quantity: number; lineIds: Set<string> }>();
  for (const line of lines) {
    for (const [itemId, quantity] of needsOf(line)) {
      if (quantity > 0) {
        const known = demand.get(itemId) ?? { quantity: 0, lineIds: new Set() };
        known.quantity += quantity;
        known.lineIds.add(line.id);
        demand.set(itemId, known);
      }
    }
  }
  return [...demand].map(([itemId, { quantity, lineIds }]) => ({
    itemId,
    quantity,
    lineIds: [...lineIds],
  }));
}

/** An item can be there more than once, for example as the model and as its own accessory. */
function needsOf(line: DemandLine): [itemId: string, quantity: number][] {
  if ('components' in line) {
    return line.components.map(({ itemId, quantityPerKit }) => [
      itemId,
      quantityPerKit * line.quantity,
    ]);
  }
  return [
    [line.itemId, line.quantity],
    ...line.accessories.map((accessory): [string, number] => [
      accessory.itemId,
      unitsOf(accessory, line.quantity),
    ]),
  ];
}

function unitsOf({ kind, quantityPerUnit, chosen }: Accessory, parents: number): number {
  const byRule = quantityPerUnit * parents;
  switch (kind) {
    case 'mandatory':
      return Math.max(byRule, chosen ?? 0);
    case 'default':
      return chosen ?? byRule;
    case 'optional':
      return chosen ?? 0;
  }
}

/** The stock of an item at the location, and the buffers of its model. */
interface ItemStock {
  readonly stock: Stock;
  readonly buffers: Buffers;
}

/** By item. Without the reservations of the order that is asked about, or it would compete with itself. */
type Stocks = ReadonlyMap<string, ItemStock>;

export interface ItemAnswer extends ItemDemand {
  readonly availability: Availability;
}

/** For each item that the lines need, what they need of it together and what there is. */
export function availabilityOfLines(
  lines: readonly DemandLine[],
  stocks: Stocks,
  rental: RentalPeriod,
): ItemAnswer[] {
  return demandOf(lines).map((demand) => ({
    ...demand,
    availability: availabilityOfItem(demand.itemId, stocks, rental),
  }));
}

interface KitAnswer {
  /** Whole kits, and never below zero. */
  readonly available: number;
  /** The components that allow no more kits than that, with when and why. */
  readonly scarcest: readonly { readonly itemId: string; readonly availability: Availability }[];
}

/**
 * How many virtual kits a rental can get beside the other lines of the same order: as many as its scarcest
 * component allows.
 */
export function availabilityOfKit(
  components: readonly KitComponent[],
  otherLines: readonly DemandLine[],
  stocks: Stocks,
  rental: RentalPeriod,
): KitAnswer {
  const taken = new Map(demandOf(otherLines).map(({ itemId, quantity }) => [itemId, quantity]));
  const limits = demandOf([{ id: 'kit', quantity: 1, components }]).map(({ itemId, quantity }) => {
    const availability = availabilityOfItem(itemId, stocks, rental);
    const left = availability.available - (taken.get(itemId) ?? 0);
    return { itemId, availability, kits: Math.max(0, Math.floor(left / quantity)) };
  });
  if (limits.length === 0) {
    throw new RangeError('A kit has at least one component');
  }
  const available = Math.min(...limits.map(({ kits }) => kits));
  return {
    available,
    scarcest: limits
      .filter(({ kits }) => kits === available)
      .map(({ itemId, availability }) => ({ itemId, availability })),
  };
}

function availabilityOfItem(itemId: string, stocks: Stocks, rental: RentalPeriod): Availability {
  const item = stocks.get(itemId);
  if (!item) {
    throw new RangeError(`The stock of ${itemId} was not passed`);
  }
  return availabilityFor(item.stock, rental, item.buffers);
}
