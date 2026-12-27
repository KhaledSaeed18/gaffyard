import type { DemandLine, ItemAnswer } from './demand.ts';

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
  readonly lines: readonly Pick<DemandLine, 'id'>[];
  /** Those of `availabilityOfLines` for all lines together. */
  readonly answers: readonly ItemAnswer[];
  /**
   * The same for the order as it was before a change: its lines and its rental then, and the stock of
   * now without the order. Empty for a new order.
   */
  readonly answersBefore: readonly ItemAnswer[];
  readonly policy: OverbookingPolicy;
  /**
   * By how many units an item may be overbooked at most, under either policy. An item without a limit
   * follows the policy: not at all, or without an end.
   */
  readonly shortageLimits: ReadonlyMap<string, number>;
}

/** Whether each line of an order, or of a change to one, can be confirmed. In the order of the lines. */
export function decideLines({
  lines,
  answers,
  answersBefore,
  policy,
  shortageLimits,
}: OrderToDecide): LineDecision[] {
  const items = answers.map(
    (answer): ItemToDecide => ({
      answer,
      before: answersBefore.find(({ itemId }) => itemId === answer.itemId),
      limit: limitOf(answer.itemId, policy, shortageLimits),
    }),
  );
  return lines.map(({ id }) => {
    const required = decisionsFor(id, false, items);
    if (required.length === 0) {
      throw new RangeError(`No answer is about the line ${id}`);
    }
    return { lineId: id, ...worstOf(required), accessories: decisionsFor(id, true, items) };
  });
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
  readonly before: ItemAnswer | undefined;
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
  { answer, before, limit }: ItemToDecide,
): Decision {
  const { itemId, availability } = answer;
  // An accessory that can go never takes a unit from what a line cannot do without.
  const needs = answer.needs.filter((need) => isRemovable || !need.isRemovable);
  // What others in the order now need more is no matter of a line that needs no more than before.
  const grows = unitsFor(lineId, isRemovable, answer) > unitsFor(lineId, isRemovable, before);
  const quantity = needs
    .map((need) =>
      grows
        ? need.quantity
        : Math.min(need.quantity, unitsFor(need.lineId, need.isRemovable, before)),
    )
    .reduce((sum, units) => sum + units, 0);

  const missing = quantity - availability.available;
  if (missing > 0) {
    const missingBefore = before ? before.quantity - before.availability.available : 0;
    return missing > Math.max(limit, missingBefore)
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

function unitsFor(lineId: string, isRemovable: boolean, answer: ItemAnswer | undefined): number {
  const need = answer?.needs.find((n) => n.lineId === lineId && n.isRemovable === isRemovable);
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
