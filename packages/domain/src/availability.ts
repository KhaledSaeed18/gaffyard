import { type Buffers, blockedWindow, type RentalPeriod } from './rental-period.ts';

/*
 * How many units of a model a location has free (doc 02, section 4).
 *
 * What only the caller can know, and must ensure:
 *
 * - All units and windows are of one model at one location.
 * - An order that is being changed is asked about without its own windows, and a quote that becomes an
 *   order without its hold.
 * - A line of which some units are back is split. A unit that is cleared is left out, and not passed with
 *   a new end. A unit that goes into quarantine when it comes back is left out of its order from then on:
 *   its buffer would take a second unit.
 * - A return that is late has the end that is expected now, not the one that was agreed.
 * - Units without a name are passed for one reason at a time, and bulk units that have arrived are either
 *   in `owned` or in the window of their transfer.
 * - The sub-rental for a booking lasts as long as the booking with its buffers.
 */

/** What makes the number of free units change. A new kind needs a line in `effect` too. */
export const stockWindowKind = {
  order: 'order',
  quoteHold: 'quote_hold',
  /** Lines that staff added to a confirmed order and that the customer has not accepted yet. */
  pendingLines: 'pending_lines',
  /** From the dispatch on, planned or real, at the location that the units leave. */
  transferOut: 'transfer_out',
  /** From the arrival on, planned or real, where they go to. On the way they are nowhere. */
  transferIn: 'transfer_in',
  subRental: 'sub_rental',
  /** This and a repair have no end until the asset is cleared. An expected date does not count. */
  quarantine: 'quarantine',
  repair: 'repair',
  /** From the day on which a mandatory inspection is due until the asset has passed it. */
  inspectionOverdue: 'inspection_overdue',
  /** Contents of a fixed kit, for as long as it is intact. The kit has a stock of its own. */
  inFixedKit: 'in_fixed_kit',
} as const;

type StockWindowKind = (typeof stockWindowKind)[keyof typeof stockWindowKind];

/** `claims`: a customer has a right to units. `idles`: units are at the location and not for rent. */
const effect: Record<StockWindowKind, 'claims' | 'arrives' | 'leaves' | 'idles'> = {
  order: 'claims',
  quote_hold: 'claims',
  pending_lines: 'claims',
  transfer_out: 'leaves',
  transfer_in: 'arrives',
  sub_rental: 'arrives',
  quarantine: 'idles',
  repair: 'idles',
  inspection_overdue: 'idles',
  in_fixed_kit: 'idles',
};

/** Units that come or go for a time: `[start, end)`, and `Infinity` as the end of what has none yet. */
export interface StockWindow extends RentalPeriod {
  /** The record that it comes from. */
  readonly id: string;
  readonly kind: StockWindowKind;
  /** Always above zero. The kind says whether the units come or go. */
  readonly quantity: number;
  /**
   * Those of the units that are known by now. Empty for bulk stock and before the allocation. A named
   * asset that is not for rent for two reasons at once is missing once, and an order for it still needs
   * a unit. Of units without a name nobody can tell, so each window counts.
   */
  readonly assetIds: readonly string[];
}

/** A customer's claim on stock. It is no `StockWindow`: its buffers and its expiry still count. */
export type Reservation = Pick<StockWindow, 'id' | 'quantity' | 'assetIds'> & {
  readonly rental: RentalPeriod;
} & (
    | { readonly kind: 'order'; readonly expiresAt?: never }
    /** From `expiresAt` on it claims nothing. */
    | { readonly kind: 'quote_hold' | 'pending_lines'; readonly expiresAt: number }
  );

/** The windows that reservations block now: without the expired ones, and with the buffers of the model. */
export function reservedWindows(
  reservations: readonly Reservation[],
  buffers: Buffers,
  now: number,
): StockWindow[] {
  return reservations
    .filter(({ expiresAt = Number.POSITIVE_INFINITY }) => {
      if (Number.isNaN(expiresAt)) {
        throw new RangeError('A hold expires at an instant');
      }
      return now < expiresAt;
    })
    .map(({ id, kind, quantity, assetIds, rental }) => ({
      id,
      kind,
      quantity,
      assetIds,
      ...blockedWindow(rental, buffers),
    }));
}

export interface Stock {
  /**
   * What the location has when no window says otherwise: the assets, or a number for bulk stock. Lost,
   * sold and written-off units are not in it.
   */
  readonly owned: number | readonly string[];
  readonly windows: readonly StockWindow[];
}

/** A part of the period in which nothing changes. */
interface StockStep extends RentalPeriod {
  /** Below zero when more is promised than there is. */
  readonly free: number;
}

/**
 * The free units over any stretch of time, for a timeline. A step ends wherever something may change.
 * For a new booking, use `availabilityFor`, which knows about its buffers.
 */
export function stockSteps({ owned, windows }: Stock, period: RentalPeriod): StockStep[] {
  refuseInvalid(period);
  const isBulk = typeof owned === 'number';
  if (isBulk && !(Number.isInteger(owned) && owned >= 0)) {
    throw new RangeError(`${owned} is not a number of units`);
  }
  const units: UnitsForATime[] = [{ ...period, units: isBulk ? owned : 0 }];
  for (const window of windows) {
    refuseInvalidWindow(window);
    const { start, end, kind, quantity, assetIds } = window;
    if (overlaps(window, period)) {
      // The named assets follow below, each one by itself.
      const counted = isBulk || effect[kind] === 'claims' ? quantity : quantity - assetIds.length;
      units.push({ start, end, units: effect[kind] === 'arrives' ? counted : -counted });
    }
  }
  if (!isBulk) {
    for (const asset of assetWindows(owned, windows, period).values()) {
      units.push(...assetSteps(asset, period));
    }
  }
  return addUp(units, period);
}

interface UnitsForATime extends RentalPeriod {
  readonly units: number;
}

/** The sum of all units at each moment of the period. */
function addUp(all: readonly UnitsForATime[], period: RentalPeriod): StockStep[] {
  let free = 0;
  const changes = new Map<number, number>();
  const change = (instant: number, units: number) => {
    changes.set(instant, (changes.get(instant) ?? 0) + units);
  };
  for (const { start, end, units } of all) {
    if (start > period.start) {
      change(start, units);
    } else {
      free += units;
    }
    if (end < period.end) {
      change(end, -units);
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

interface AssetWindows {
  readonly isOwned: boolean;
  /** Without the claims of customers. */
  readonly windows: StockWindow[];
}

/** For each asset that is or comes here, what happens to it in the period. */
function assetWindows(
  owned: readonly string[],
  windows: readonly StockWindow[],
  period: RentalPeriod,
): Map<string, AssetWindows> {
  const all = new Map<string, AssetWindows>();
  for (const assetId of owned) {
    all.set(assetId, { isOwned: true, windows: [] });
  }
  for (const window of windows) {
    if (effect[window.kind] !== 'claims' && overlaps(window, period)) {
      for (const assetId of window.assetIds) {
        const known = all.get(assetId) ?? { isOwned: false, windows: [] };
        known.windows.push(window);
        all.set(assetId, known);
      }
    }
  }
  return all;
}

/** When one asset is here and for rent, as 1, and when not, as 0. */
function assetSteps({ isOwned, windows }: AssetWindows, period: RentalPeriod): UnitsForATime[] {
  const instants = new Set([period.start]);
  for (const { start, end } of windows) {
    for (const instant of [start, end]) {
      if (instant > period.start && instant < period.end) {
        instants.add(instant);
      }
    }
  }
  const starts = [...instants].sort((a, b) => a - b);
  return starts.map((start, index) => {
    const now = windows.filter((window) => window.start <= start && start < window.end);
    const count = (what: string) => now.filter(({ kind }) => effect[kind] === what).length;
    const isHere = (isOwned ? 1 : 0) + count('arrives') > count('leaves');
    return {
      start,
      end: starts[index + 1] ?? period.end,
      units: isHere && count('idles') === 0 ? 1 : 0,
    };
  });
}

export interface Availability {
  /** The lowest number of free units at any moment: units, whichever they are. */
  readonly available: number;
  /** When it is that low, and everything that takes units away then. */
  readonly lowest: readonly (RentalPeriod & { readonly causes: readonly StockWindow[] })[];
  /**
   * The assets that are here and unclaimed for the whole time, or `null` for bulk stock. There can be
   * fewer than `available`. Then staff must move another booking to another asset, if that is possible.
   */
  readonly freeAssets: readonly string[] | null;
}

/** What a new booking can get. Its own buffers need units too, so the answer is for both. */
export function availabilityFor(
  stock: Stock,
  rental: RentalPeriod,
  buffers: Buffers,
): Availability {
  refuseInvalid(rental);
  const period = blockedWindow(rental, buffers);
  const steps = stockSteps(stock, period);
  const available = steps.reduce((least, { free }) => Math.min(least, free), Infinity);
  const lowest = steps.filter(({ free }) => free === available);
  return {
    available,
    lowest: withCauses(
      lowest,
      stock.windows.filter((window) => overlaps(window, period)),
    ),
    freeAssets:
      typeof stock.owned === 'number' ? null : freeAssets(stock.owned, stock.windows, period),
  };
}

/**
 * Each step with everything that takes units away in it. Steps that follow each other with the same causes
 * are one.
 *
 * The time grows with the number of steps times the number of windows in the period. That is nothing for
 * a few days. For a period of 5,000 bookings that follow each other without a gap it is 60 to 90 ms, and
 * for 10,000 it is 190 to 410 ms (doc 06, follow-ups of M1).
 */
function withCauses(
  steps: readonly StockStep[],
  windows: readonly StockWindow[],
): Availability['lowest'] {
  const taking = windows.filter(({ kind }) => effect[kind] !== 'arrives');
  const parts: { start: number; end: number; causes: StockWindow[] }[] = [];
  for (const { start, end } of steps) {
    const causes = taking.filter((window) => overlaps(window, { start, end }));
    const last = parts.at(-1);
    if (last?.end === start && isSameList(last.causes, causes)) {
      last.end = end;
    } else {
      parts.push({ start, end, causes });
    }
  }
  return parts;
}

function isSameList(a: readonly StockWindow[], b: readonly StockWindow[]): boolean {
  return a.length === b.length && a.every((window, index) => window === b[index]);
}

function freeAssets(
  owned: readonly string[],
  windows: readonly StockWindow[],
  period: RentalPeriod,
): string[] {
  const claimed = new Set(
    windows
      .filter((window) => effect[window.kind] === 'claims' && overlaps(window, period))
      .flatMap(({ assetIds }) => assetIds),
  );
  return [...assetWindows(owned, windows, period)]
    .filter(
      ([assetId, asset]) =>
        !claimed.has(assetId) && assetSteps(asset, period).every(({ units }) => units === 1),
    )
    .map(([assetId]) => assetId);
}

function refuseInvalid({ start, end }: RentalPeriod): void {
  if (!(end > start)) {
    throw new RangeError('Availability needs a period that ends after its start');
  }
}

/** Such a window would be passed over without a word, and the answer be too high. */
function refuseInvalidWindow({ id, start, end, quantity, assetIds }: StockWindow): void {
  if (!(end >= start)) {
    throw new RangeError(`The window of ${id} ends before it starts`);
  }
  if (!Number.isInteger(quantity) || quantity < Math.max(1, assetIds.length)) {
    throw new RangeError(`The window of ${id} has no valid number of units`);
  }
}

/** Two that only touch do not overlap, and one of no length overlaps nothing. */
function overlaps(a: RentalPeriod, b: RentalPeriod): boolean {
  return a.start < a.end && a.start < b.end && b.start < a.end;
}
