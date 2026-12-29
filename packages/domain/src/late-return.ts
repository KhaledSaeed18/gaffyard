import {
  isClaim,
  isOut,
  lowestOf,
  overlaps,
  type Reservation,
  realWindow,
  type Stock,
  type StockWindow,
  stockSteps,
  stockWindowKind,
} from './availability.ts';
import { type Buffers, blockedWindow } from './rental-period.ts';

interface OutOrder {
  /** With all of its units at the customer. What is back already is another reservation. */
  readonly order: Extract<Reservation, { kind: 'order' }>;
  /** Without this order. Others that are out are passed as out, or they would be listed as waiting. */
  readonly stock: Stock;
  /** Those of the model. */
  readonly buffers: Buffers;
  readonly now: number;
}

interface Collision {
  /** An order, a hold or added lines that no customer has got yet. */
  readonly window: StockWindow;
  /** From when on there are too few units. Never before now. */
  readonly from: number;
  /** How many the model is short of at the worst moment of the window, for all that need it then. */
  readonly missing: number;
}

interface LateReturn {
  /** The first moment at which the units can be ready again, if they come back now. */
  readonly blockedUntil: number;
  /** The reservations that may not get their units, because this order is late. */
  readonly collisions: readonly Collision[];
  /** The reservations for one of its assets, short or not. They need another one. */
  readonly toReallocate: readonly StockWindow[];
}

/** What an order that is still out does to others, or `null` as long as it is not late. */
export function lateReturnOf({ order, stock, buffers, now }: OutOrder): LateReturn | null {
  const agreed = blockedWindow(order.rental, buffers);
  const late = realWindow(order, buffers, now);
  if (!isOut(order) || now <= order.rental.end) {
    return null;
  }
  // Until its agreed end the order had a right to the units, and what is over cannot be helped.
  const extension = { start: Math.max(now, agreed.end), end: late.end };
  const { id, quantity, assetIds, handedOver = [] } = order;
  const own = { id, kind: stockWindowKind.order, quantity, assetIds, handedOver, ...late };
  const steps = stockSteps({ ...stock, windows: [...stock.windows, own] }, extension);
  const short = steps.filter(({ free }) => free < 0);
  const waiting = stock.windows.filter(
    (window) => isClaim(window) && !window.isServed && overlaps(window, extension),
  );
  return {
    blockedUntil: late.end,
    collisions: waiting.flatMap((window) => {
      const moments = short.filter((step) => overlaps(step, window));
      return moments
        .slice(0, 1)
        .map(({ start }) => ({ window, from: start, missing: -lowestOf(moments) }));
    }),
    toReallocate: waiting.filter((window) =>
      window.assetIds.some((assetId) => assetIds.includes(assetId)),
    ),
  };
}
