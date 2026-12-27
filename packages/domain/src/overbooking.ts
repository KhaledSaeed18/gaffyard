import type { ItemAnswer } from './demand.ts';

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
  /** More than there is, and within what is allowed. */
  shortage: 'shortage',
  /** More than there is, and more than is allowed. */
  overbookingNotAllowed: 'overbooking_not_allowed',
  /** Enough units, but too few assets that are free all the time. A warning that decides nothing. */
  tooFewFreeAssets: 'too_few_free_assets',
} as const;

interface StockReason {
  readonly code: (typeof stockReason)[keyof typeof stockReason];
  readonly itemId: string;
  /**
   * How many units are missing. Of a shortage, all that the item is short of, with the order and with
   * what was promised before it.
   */
  readonly missing: number;
}

interface LineDecision {
  readonly lineId: string;
  readonly decision: StockDecision;
  readonly reasons: readonly StockReason[];
}

/**
 * Whether each line of an order can be confirmed. `answers` are those of `availabilityOfLines` for the
 * whole order, so an item that is short is a reason for every line that needs it.
 *
 * `shortageLimits` says by how many units an item may be overbooked. An item without a limit follows the
 * policy: not at all, or without an end.
 */
export function decideLines(
  answers: readonly ItemAnswer[],
  policy: OverbookingPolicy,
  shortageLimits: ReadonlyMap<string, number>,
): LineDecision[] {
  const byLine = new Map<string, StockReason[]>();
  for (const answer of answers) {
    const limit =
      shortageLimits.get(answer.itemId) ??
      (policy === overbookingPolicy.prevent ? 0 : Number.POSITIVE_INFINITY);
    const reasons = reasonsOf(answer, limit);
    for (const lineId of answer.lineIds) {
      byLine.set(lineId, [...(byLine.get(lineId) ?? []), ...reasons]);
    }
  }
  return [...byLine].map(([lineId, reasons]) => ({
    lineId,
    decision: decisionFor(reasons),
    reasons,
  }));
}

function reasonsOf({ itemId, quantity, availability }: ItemAnswer, limit: number): StockReason[] {
  const missing = quantity - availability.available;
  if (missing > 0) {
    const code = missing > limit ? stockReason.overbookingNotAllowed : stockReason.shortage;
    return [{ code, itemId, missing }];
  }
  const { freeAssets } = availability;
  if (freeAssets !== null && freeAssets.length < quantity) {
    return [{ code: stockReason.tooFewFreeAssets, itemId, missing: quantity - freeAssets.length }];
  }
  return [];
}

function decisionFor(reasons: readonly StockReason[]): StockDecision {
  const codes = new Set(reasons.map(({ code }) => code));
  if (codes.has(stockReason.overbookingNotAllowed)) {
    return stockDecision.refuse;
  }
  return codes.has(stockReason.shortage)
    ? stockDecision.confirmWithShortage
    : stockDecision.confirm;
}
