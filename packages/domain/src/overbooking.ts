import {
  availabilityOfLines,
  type DemandLine,
  type ItemAnswer,
  type OrderBefore,
  type Stocks,
} from './demand.ts';
import type { RentalPeriod } from './rental-period.ts';

/** What a tenant does when an order asks for more than there is (doc 02, section 4, rule 8). */
export const overbookingPolicy = {
  prevent: 'prevent',
  allowWithWarning: 'allow_with_warning',
} as const;

type OverbookingPolicy = (typeof overbookingPolicy)[keyof typeof overbookingPolicy];

export const stockDecision = {
  confirm: 'confirm',
  /** The order is good, and staff have to find the units that are missing. */
  confirmWithShortage: 'confirm_with_shortage',
  refuse: 'refuse',
} as const;

type StockDecision = (typeof stockDecision)[keyof typeof stockDecision];

export const stockReason = {
  /** More than there is, and good all the same. */
  shortage: 'shortage',
  /** More than there is, and more than is allowed. */
  overbookingNotAllowed: 'overbooking_not_allowed',
} as const;

export const stockWarning = {
  /** Enough units at each moment, but too few that are there all the time. Somebody may have to change. */
  tooFewUnitsThroughout: 'too_few_units_throughout',
} as const;

interface MissingUnits<Code> {
  readonly code: Code;
  readonly itemId: string;
  /**
   * How many units are missing. Of a shortage, all that the item is short of, with the order and with
   * what was promised before it.
   */
  readonly missing: number;
}

interface Decision {
  readonly decision: StockDecision;
  /** Why it is not a plain `confirm`. */
  readonly reasons: readonly MissingUnits<(typeof stockReason)[keyof typeof stockReason]>[];
  /** What staff should know. They decide nothing. */
  readonly warnings: readonly MissingUnits<(typeof stockWarning)[keyof typeof stockWarning]>[];
}

interface LineDecision extends Decision {
  readonly lineId: string;
  /** Default and optional accessories. Without one that is refused, the line is still good. */
  readonly accessories: readonly (Decision & { readonly itemId: string })[];
}

interface OrderToDecide {
  readonly lines: readonly DemandLine[];
  /** Without the reservations of this order. */
  readonly stocks: Stocks;
  readonly rental: RentalPeriod;
  /**
   * What is over needs no units, so only the hours from now on count. An order whose days are all over is
   * refused: one that is late is asked about with the end that is expected now.
   */
  readonly now: number;
  /** Only for the change of an order that is confirmed and holds stock: the order as it is stored. */
  readonly before?: OrderBefore | undefined;
  readonly policy: OverbookingPolicy;
  /**
   * By how many units an item may be overbooked at most, under either policy. An item without a limit
   * follows the policy: not at all, or without an end.
   */
  readonly shortageLimits: ReadonlyMap<string, number>;
}

/** Whether each line of an order, or of a change to one, can be confirmed. In the order of the lines. */
export function decideOrder({
  lines,
  stocks,
  rental,
  now,
  before,
  policy,
  shortageLimits,
}: OrderToDecide): LineDecision[] {
  const items = availabilityOfLines(lines, stocks, rental, before, now).map(
    (answer): ItemToDecide => ({ answer, limit: limitOf(answer.itemId, policy, shortageLimits) }),
  );
  return lines.map(({ id }) => ({
    lineId: id,
    ...worstOf(decisionsFor(id, false, items)),
    accessories: decisionsFor(id, true, items),
  }));
}

/** Only the policy that allows overbooking by its name does so. */
function limitOf(
  itemId: string,
  policy: OverbookingPolicy,
  shortageLimits: ReadonlyMap<string, number>,
): number {
  const limit = shortageLimits.get(itemId);
  if (limit === undefined) {
    return policy === overbookingPolicy.allowWithWarning ? Number.POSITIVE_INFINITY : 0;
  }
  if (!(Number.isInteger(limit) && limit >= 0)) {
    throw new RangeError(`${limit} is not a shortage limit for ${itemId}`);
  }
  return limit;
}

interface ItemToDecide {
  readonly answer: ItemAnswer;
  readonly limit: number;
}

function decisionsFor(
  lineId: string,
  isRemovable: boolean,
  items: readonly ItemToDecide[],
): (Decision & { itemId: string })[] {
  return items
    .filter(({ answer }) => unitsFor(lineId, isRemovable, answer) > 0)
    .map((item) => ({ itemId: item.answer.itemId, ...decideItem(lineId, isRemovable, item) }));
}

function decideItem(
  lineId: string,
  isRemovable: boolean,
  { answer, limit }: ItemToDecide,
): Decision {
  const { itemId, availability, before } = answer;
  const quantity = unitsToCount(lineId, isRemovable, answer);
  const missing = quantity - availability.available;
  if (missing > 0) {
    // Where the order was short before, it may stay as short as it was. Anywhere else, and with more
    // units than before, the change is like a new order.
    const isAsBefore = before !== null && quantity <= before.quantity;
    const free = isAsBefore ? before.availableOutside : availability.available;
    return quantity - free > limit
      ? {
          decision: stockDecision.refuse,
          reasons: [{ code: stockReason.overbookingNotAllowed, itemId, missing }],
          warnings: [],
        }
      : {
          decision: stockDecision.confirmWithShortage,
          reasons: [{ code: stockReason.shortage, itemId, missing }],
          warnings: [],
        };
  }
  const changing = quantity - availability.freeThroughout;
  return {
    decision: stockDecision.confirm,
    reasons: [],
    warnings:
      changing > 0 ? [{ code: stockWarning.tooFewUnitsThroughout, itemId, missing: changing }] : [],
  };
}

/** How many units of an item the order needs, as far as the decision about a line, or its accessory, goes. */
function unitsToCount(lineId: string, isRemovable: boolean, answer: ItemAnswer): number {
  const { needs, before } = answer;
  // What others now need more is no matter of a line that needs no more than before.
  const grows = unitsFor(lineId, isRemovable, answer) > unitsFor(lineId, isRemovable, before);
  return needs
    .filter((need) => isRemovable || !need.isRemovable)
    .map((need) => {
      // An accessory that can go never takes a unit from what a line cannot do without.
      const countsInFull = grows || (isRemovable && !need.isRemovable);
      return countsInFull
        ? need.quantity
        : Math.min(need.quantity, unitsFor(need.lineId, need.isRemovable, before));
    })
    .reduce((sum, units) => sum + units, 0);
}

function unitsFor(
  lineId: string,
  isRemovable: boolean,
  demand: Pick<ItemAnswer, 'needs'> | null,
): number {
  const need = demand?.needs.find((n) => n.lineId === lineId && n.isRemovable === isRemovable);
  return need?.quantity ?? 0;
}

const badness: Record<StockDecision, number> = { confirm: 0, confirm_with_shortage: 1, refuse: 2 };

function worstOf(all: readonly Decision[]): Decision {
  return {
    decision: all.reduce<StockDecision>(
      (worst, { decision }) => (badness[decision] > badness[worst] ? decision : worst),
      stockDecision.confirm,
    ),
    reasons: all.flatMap(({ reasons }) => reasons),
    warnings: all.flatMap(({ warnings }) => warnings),
  };
}
