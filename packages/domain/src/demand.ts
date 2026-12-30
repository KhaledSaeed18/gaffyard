import {
  type Availability,
  availabilityFor,
  fromNow,
  type InHand,
  lowestOf,
  type Stock,
  stockSteps,
} from './availability.ts';
import { type Buffers, blockedWindow, type RentalPeriod } from './rental-period.ts';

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
  /**
   * For the whole line, 0 when it was removed, and `null` as long as nobody has chosen. It does not follow
   * a later change of the quantity of the line.
   */
  readonly chosen: number | null;
}

interface KitComponent {
  readonly itemId: string;
  readonly quantityPerKit: number;
}

/** A model, or a fixed kit, which has no accessories: what belongs to it is in its case. */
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

interface Need {
  readonly lineId: string;
  /** A default or optional accessory, without which the line would still be good. */
  readonly isRemovable: boolean;
  readonly quantity: number;
}

interface ItemDemand {
  readonly itemId: string;
  readonly quantity: number;
  /** Which lines need it. At most two for each line, one of them removable. */
  readonly needs: readonly Need[];
}

/** What all lines need together, each item once, in the order in which the lines name them. */
export function demandOf(lines: readonly DemandLine[]): ItemDemand[] {
  if (new Set(lines.map(({ id }) => id)).size < lines.length) {
    throw new RangeError('Two lines have the same id');
  }
  const demand = new Map<string, Need[]>();
  for (const line of lines) {
    for (const { itemId, quantity, isRemovable } of partsOf(line)) {
      const needs = demand.get(itemId) ?? [];
      const known = needs.find((n) => n.lineId === line.id && n.isRemovable === isRemovable);
      const others = needs.filter((need) => need !== known);
      const sum = quantity + (known?.quantity ?? 0);
      demand.set(itemId, [...others, { lineId: line.id, isRemovable, quantity: sum }]);
    }
  }
  return [...demand].map(([itemId, needs]) => ({ itemId, quantity: unitsIn(needs), needs }));
}

function unitsIn(needs: readonly { readonly quantity: number }[]): number {
  return needs.reduce((sum, { quantity }) => sum + quantity, 0);
}

interface LinePart {
  readonly itemId: string;
  /** Above zero, for the whole line. */
  readonly quantity: number;
  readonly isRemovable: boolean;
}

/** An item can be there more than once, for example as the model and as its own accessory. */
function partsOf(line: DemandLine): LinePart[] {
  refuseInvalidLine(line);
  if ('components' in line) {
    return line.components.map(({ itemId, quantityPerKit }) => ({
      itemId,
      quantity: quantityPerKit * line.quantity,
      isRemovable: false,
    }));
  }
  return [{ itemId: line.itemId, quantity: line.quantity, isRemovable: false }, ...addedTo(line)];
}

function addedTo({ accessories, quantity: parents }: ItemLine): LinePart[] {
  return accessories
    .map((accessory) => ({
      itemId: accessory.itemId,
      quantity: unitsOf(accessory, parents),
      isRemovable: accessory.kind !== accessoryKind.mandatory,
    }))
    .filter(({ quantity }) => quantity > 0);
}

/** A need that is no number would disappear without a word, and the order be confirmed without it. */
function refuseInvalidLine(line: DemandLine): void {
  refuseInvalidUnits(line.id, line.quantity);
  if ('components' in line) {
    if (line.components.length === 0) {
      throw new RangeError(`${line.id} is a kit without a component`);
    }
    for (const { itemId, quantityPerKit } of line.components) {
      refuseInvalidUnits(itemId, quantityPerKit);
    }
    return;
  }
  for (const { itemId, quantityPerUnit, chosen } of line.accessories) {
    refuseInvalidUnits(itemId, quantityPerUnit);
    if (chosen !== null && chosen !== 0) {
      refuseInvalidUnits(itemId, chosen);
    }
  }
}

function refuseInvalidUnits(id: string, units: number): void {
  if (!(Number.isInteger(units) && units > 0)) {
    throw new RangeError(`${units} is not a number of units of ${id}`);
  }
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

interface MissingAccessory {
  readonly itemId: string;
  /** For the whole line. */
  readonly missing: number;
  /** The models of the line that need it. */
  readonly parentIds: readonly string[];
}

/**
 * The mandatory accessories that a line should have and does not, for example because a component of a kit
 * was swapped for a model with other rules. Nothing is added to the line: whoever saves a kit or confirms
 * a line has to ask, and must not let it pass in silence. It says nothing about the parts of a fixed kit.
 *
 * `rules` are the mandatory accessories of each model as the catalogue has them now. A model without any
 * may be left out.
 */
export function missingAccessories(
  line: DemandLine,
  rules: ReadonlyMap<string, readonly Pick<Accessory, 'itemId' | 'quantityPerUnit'>[]>,
): MissingAccessory[] {
  const parts = partsOf(line);
  // The model of a line is no accessory of itself. In a kit, every component can be one of another.
  const [parents, present] =
    'components' in line ? [parts, parts] : [parts.slice(0, 1), addedTo(line)];
  const required = new Map<string, { units: number; parentIds: Set<string> }>();
  for (const { itemId: parentId, quantity } of parents) {
    for (const { itemId, quantityPerUnit } of rules.get(parentId) ?? []) {
      refuseInvalidUnits(itemId, quantityPerUnit);
      const known = required.get(itemId) ?? { units: 0, parentIds: new Set() };
      known.units += quantity * quantityPerUnit;
      known.parentIds.add(parentId);
      required.set(itemId, known);
    }
  }
  return [...required]
    .map(([itemId, { units, parentIds }]) => ({
      itemId,
      missing: units - unitsIn(present.filter((part) => part.itemId === itemId)),
      parentIds: [...parentIds],
    }))
    .filter(({ missing }) => missing > 0);
}

/** The stock of an item at the location, and the buffers of its model. */
interface ItemStock {
  readonly stock: Stock;
  readonly buffers: Buffers;
}

/** By item. Without the reservations of the order that is asked about, or it would compete with itself. */
export type Stocks = ReadonlyMap<string, ItemStock>;

export interface ItemAnswer extends ItemDemand {
  readonly availability: Availability;
  /** `null` when the order did not need the item before, or is new. */
  readonly before: DemandBefore | null;
}

interface DemandBefore extends Omit<ItemDemand, 'itemId'> {
  /**
   * The lowest number free at the moments that the order did not block before. A shortage of the order
   * as it was says nothing about them. Without such a moment, there is no end to it.
   */
  readonly availableOutside: number;
}

/**
 * An order as it was before a change. It gives a right to the shortage that the order had. So pass it only
 * for an order that is confirmed and holds stock, with its lines and its rental as they are stored. A
 * request or a quote is decided like a new order, also when it had a hold.
 */
export interface OrderBefore {
  readonly lines: readonly DemandLine[];
  readonly rental: RentalPeriod;
  /**
   * By item, the assets that its customer has got. The stocks are without the windows of this order, so
   * only this says that it needs no other asset for one that is not for rent any more.
   */
  readonly handedOver: ReadonlyMap<string, readonly string[]>;
}

/**
 * For each item that the lines need, what they need of it together and what there is. For the change of an
 * order, `before` is the order as it was. The hours before `now` are over, and need nothing.
 */
export function availabilityOfLines(
  lines: readonly DemandLine[],
  stocks: Stocks,
  rental: RentalPeriod,
  before?: OrderBefore,
  now?: number,
): ItemAnswer[] {
  if (before) {
    // Its rental is wrong also when no item needs it here.
    blockedWindow(before.rental, { beforeMinutes: 0, afterMinutes: 0 });
  }
  const demandBefore = before ? demandOf(before.lines) : [];
  return demandOf(lines).map((demand) => {
    const { itemId } = demand;
    const { stock, buffers } = stockOf(itemId, stocks);
    const known = demandBefore.find((some) => some.itemId === itemId);
    const had = before && blockedWindow(before.rental, buffers);
    const inHand = had && { assetIds: before.handedOver.get(itemId) ?? [], had };
    return {
      ...demand,
      availability: availabilityFor(stock, rental, buffers, { now, inHand }),
      before:
        inHand && known
          ? {
              quantity: known.quantity,
              needs: known.needs,
              availableOutside: availableOutside(
                stock,
                fromNow(blockedWindow(rental, buffers), now),
                inHand,
              ),
            }
          : null,
    };
  });
}

function availableOutside(stock: Stock, period: RentalPeriod, inHand: InHand): number {
  const { had } = inHand;
  const outside = [
    { start: period.start, end: Math.min(period.end, had.start) },
    { start: Math.max(period.start, had.end), end: period.end },
  ].filter(({ start, end }) => start < end);
  return lowestOf(outside.flatMap((some) => stockSteps(stock, some, inHand)));
}

interface KitAnswer {
  /** Whole kits, and never below zero. */
  readonly available: number;
  /**
   * How many of them can keep all their units from start to end, after the other lines of the order. When
   * the order wants more, some component may have to be changed on the way, and not only the scarcest.
   */
  readonly availableThroughout: number;
  /** The components that allow no more kits than `available`, with when and why. */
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
    const { stock, buffers } = stockOf(itemId, stocks);
    const availability = availabilityFor(stock, rental, buffers);
    const kitsFrom = (units: number) =>
      Math.max(0, Math.floor((units - (taken.get(itemId) ?? 0)) / quantity));
    const kits = kitsFrom(availability.available);
    return { itemId, availability, kits, throughout: kitsFrom(availability.freeThroughout) };
  });
  const available = Math.min(...limits.map(({ kits }) => kits));
  return {
    available,
    availableThroughout: Math.min(...limits.map(({ throughout }) => throughout)),
    scarcest: limits
      .filter(({ kits }) => kits === available)
      .map(({ itemId, availability }) => ({ itemId, availability })),
  };
}

function stockOf(itemId: string, stocks: Stocks): ItemStock {
  const item = stocks.get(itemId);
  if (!item) {
    throw new RangeError(`The stock of ${itemId} was not passed`);
  }
  return item;
}
