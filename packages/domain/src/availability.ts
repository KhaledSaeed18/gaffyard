import { type Buffers, blockedWindow, type RentalPeriod } from './rental-period.ts';

/*
 * How many units of a model a location has free (doc 02, section 4). The caller chooses the model and the
 * location and passes only what belongs to them. With the windows of all locations, the same functions
 * give the total.
 */

/** What makes the number of free units change. A new kind needs a line in `direction` too. */
export const stockWindowKind = {
  order: 'order',
  quoteHold: 'quote_hold',
  /** Lines that staff added to a confirmed order and that the customer has not accepted yet. */
  pendingLines: 'pending_lines',
  /** From the dispatch on, at the location that the units leave. */
  transferOut: 'transfer_out',
  /** From the receipt on, at the location that they go to. On the way they are nowhere. */
  transferIn: 'transfer_in',
  subRental: 'sub_rental',
  quarantine: 'quarantine',
  repair: 'repair',
} as const;

type StockWindowKind = (typeof stockWindowKind)[keyof typeof stockWindowKind];

const direction: Record<StockWindowKind, 1 | -1> = {
  order: -1,
  quote_hold: -1,
  pending_lines: -1,
  transfer_out: -1,
  transfer_in: 1,
  sub_rental: 1,
  quarantine: -1,
  repair: -1,
};

/**
 * Units that come or go for a time: `[start, end)`, and `Infinity` as the end of what has none yet.
 *
 * Every window counts. That is right for an order whose asset is in repair, because the order still needs
 * a unit. A unit that is away for two reasons, such as a transfer during a repair, must be passed once.
 */
export interface StockWindow extends RentalPeriod {
  /** The record that it comes from. */
  readonly id: string;
  readonly kind: StockWindowKind;
  /** Always above zero. The kind says whether the units come or go. */
  readonly quantity: number;
  /** Those of the units that are known by now. Empty for bulk stock and before the allocation. */
  readonly assetIds: readonly string[];
}

/** A customer's claim on stock, before the buffers. */
interface Reservation extends StockWindow {
  readonly kind: 'order' | 'quote_hold' | 'pending_lines';
  /** From then on it claims nothing. `null` for a confirmed order. */
  readonly expiresAt: number | null;
}

/** The windows that reservations block now: without the expired ones, and with the buffers of the model. */
export function reservedWindows(
  reservations: readonly Reservation[],
  buffers: Buffers,
  now: number,
): StockWindow[] {
  return reservations
    .filter(({ expiresAt }) => expiresAt === null || now < expiresAt)
    .map(({ expiresAt: _expiresAt, ...reservation }) => ({
      ...reservation,
      ...blockedWindow(reservation, buffers),
    }));
}

interface Stock {
  /** Units that the location has when no window says otherwise. Lost, sold and written-off ones are not. */
  readonly owned: number;
  readonly windows: readonly StockWindow[];
}

/** A part of the period in which nothing changes. */
interface StockStep extends RentalPeriod {
  /** Below zero when more is promised than there is. */
  readonly free: number;
}

/** The free units over a period, step by step. A step ends wherever a window starts or ends. */
export function stockSteps({ owned, windows }: Stock, period: RentalPeriod): StockStep[] {
  if (!(period.end > period.start)) {
    throw new RangeError('Availability needs a period that ends after its start');
  }
  let free = owned;
  const changes = new Map<number, number>();
  const change = (instant: number, units: number) => {
    changes.set(instant, (changes.get(instant) ?? 0) + units);
  };
  for (const window of windows) {
    if (overlaps(window, period)) {
      const units = direction[window.kind] * window.quantity;
      if (window.start > period.start) {
        change(window.start, units);
      } else {
        free += units;
      }
      if (window.end < period.end) {
        change(window.end, -units);
      }
    }
  }
  const steps: StockStep[] = [];
  let start = period.start;
  for (const [end, units] of [...changes].sort(([a], [b]) => a - b)) {
    steps.push({ start, end, free });
    start = end;
    free += units;
  }
  steps.push({ start, end: period.end, free });
  return steps;
}

interface Availability {
  /** The lowest number of free units at any moment of the period. */
  readonly available: number;
  /** When it is that low, and everything that takes units away then. */
  readonly lowest: readonly (RentalPeriod & { readonly causes: readonly StockWindow[] })[];
}

/**
 * How many units a period can still get. A new booking blocks its buffers too, so ask for its
 * `blockedWindow` and not for the rental alone.
 *
 * This counts units, whichever they are. It relies on staff to choose the assets so that each rental
 * keeps one from start to end; `freeAssets` tells which can be had without moving another booking.
 */
export function availabilityFor(stock: Stock, period: RentalPeriod): Availability {
  const steps = stockSteps(stock, period);
  const available = steps.reduce((least, { free }) => Math.min(least, free), Infinity);
  const taking = stock.windows.filter(
    (window) => direction[window.kind] < 0 && overlaps(window, period),
  );
  return {
    available,
    lowest: steps
      .filter(({ free }) => free === available)
      .map(({ start, end }) => ({
        start,
        end,
        causes: taking.filter((window) => overlaps(window, { start, end })),
      })),
  };
}

/**
 * The assets that are at the location for the whole period and that nothing has a claim on. `assetIds`
 * are those that are there when no window says otherwise. Each one is counted like a stock of one unit.
 */
export function freeAssets(
  assetIds: readonly string[],
  windows: readonly StockWindow[],
  period: RentalPeriod,
): string[] {
  const windowsOf = new Map<string, StockWindow[]>(assetIds.map((assetId) => [assetId, []]));
  const owned = new Set(assetIds);
  for (const window of windows) {
    for (const assetId of window.assetIds) {
      const known = windowsOf.get(assetId) ?? [];
      windowsOf.set(assetId, known);
      known.push({ ...window, quantity: 1 });
    }
  }
  return [...windowsOf]
    .filter(([assetId, own]) => {
      const steps = stockSteps({ owned: owned.has(assetId) ? 1 : 0, windows: own }, period);
      return steps.every(({ free }) => free > 0);
    })
    .map(([assetId]) => assetId);
}

/** Two that only touch do not overlap, and one of no length overlaps nothing. */
function overlaps(a: RentalPeriod, b: RentalPeriod): boolean {
  return a.start < a.end && a.start < b.end && b.start < a.end;
}
