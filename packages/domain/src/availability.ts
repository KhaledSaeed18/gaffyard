import { type Buffers, blockedWindow, type RentalPeriod } from './rental-period.ts';

/*
 * How many units of a model a location has free (doc 02, section 4).
 *
 * What only the caller can know, and must ensure:
 *
 * - All units and windows are of one model at one location.
 * - An order that is being changed is asked about without its own windows, and a quote that becomes an
 *   order without its hold.
 * - A line of which some units are back is split.
 * - A quarantine and a repair are passed without an end. A unit that is cleared is left out.
 * - A return that is late has the end that is expected now, not the one that was agreed.
 * - A unit that goes into quarantine or repair when it comes back is left out of its order from then on:
 *   the buffer of the order would take a second unit.
 * - Units without a name are passed for one reason at a time. Those that a transfer has brought or taken
 *   are either in `owned` or in the window of the transfer, and the sub-rental of one that leaves early
 *   ends then.
 * - A unit of a supplier that moves to another location is passed there as a sub-rental from its arrival
 *   to its end, and not as a transfer, which would bring it for good. One that would arrive at the end or
 *   later is not passed.
 * - The sub-rental for a booking lasts as long as the booking with its buffers.
 */

/** What makes the number of free units change. A new kind needs a line in `effect` too. */
export const stockWindowKind = {
  order: 'order',
  quoteHold: 'quote_hold',
  /** Lines that staff added to a confirmed order and that the customer has not accepted yet. */
  pendingLines: 'pending_lines',
  /** From the dispatch on, planned or real, at the location that the units leave. It has no end. */
  transferOut: 'transfer_out',
  /** From the arrival on, planned or real, where they go to. It has no end. On the way they are nowhere. */
  transferIn: 'transfer_in',
  subRental: 'sub_rental',
  /** This and a repair have no end until the asset is cleared. An expected date does not count. */
  quarantine: 'quarantine',
  repair: 'repair',
  /** Contents of a fixed kit, for as long as it is intact. The kit has a stock of its own. */
  inFixedKit: 'in_fixed_kit',
} as const;

type StockWindowKind = (typeof stockWindowKind)[keyof typeof stockWindowKind];

/**
 * `claims`: a customer has a right to units. `idles`: units are at the location and not for rent.
 * `visits`: units are here for the time of the window. `arrives` and `leaves` are for good.
 */
const effect: Record<StockWindowKind, 'claims' | 'arrives' | 'leaves' | 'visits' | 'idles'> = {
  order: 'claims',
  quote_hold: 'claims',
  pending_lines: 'claims',
  transfer_out: 'leaves',
  transfer_in: 'arrives',
  sub_rental: 'visits',
  quarantine: 'idles',
  repair: 'idles',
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
  if (!Number.isFinite(now)) {
    throw new RangeError('Now is an instant');
  }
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
   * sold and written-off units are not in it. Of an asset with a transfer, the transfers say where it is.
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
export function stockSteps(stock: Stock, period: RentalPeriod): StockStep[] {
  refuseInvalid(period);
  return stepsOf(stock, assetsOf(stock, period), period);
}

interface UnitsForATime extends RentalPeriod {
  readonly units: number;
}

function stepsOf(stock: Stock, assets: Assets, period: RentalPeriod): StockStep[] {
  const { owned, windows } = stock;
  const units: UnitsForATime[] = [{ ...period, units: typeof owned === 'number' ? owned : 0 }];
  for (const window of windows) {
    const { start, end } = window;
    const counted = effect[window.kind] === 'claims' ? window.quantity : nameless(window, stock);
    units.push({ start, end, units: comes(window) ? counted : -counted });
  }
  // One by one: as the arguments of one call, 100,000 of them would be too many.
  for (const part of [...assets.values()].flat()) {
    units.push(part);
  }
  return addUp(
    units.filter((some) => overlaps(some, period)),
    period,
  );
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

function comes({ kind }: StockWindow): boolean {
  return effect[kind] === 'arrives' || effect[kind] === 'visits';
}

/** The units of a window that have no name. For bulk stock that is all of them, whatever it names. */
function nameless({ quantity, assetIds }: StockWindow, { owned }: Stock): number {
  return typeof owned === 'number' ? quantity : quantity - assetIds.length;
}

/** What is known about one asset, at any time. */
interface AssetRecord {
  readonly isOwned: boolean;
  readonly moves: StockWindow[];
  readonly visits: StockWindow[];
  readonly idles: StockWindow[];
}

/** A part of the period, with 1 when the asset is here and for rent, and 0 when not. */
interface AssetPart extends UnitsForATime {
  /** Why it is 0. Empty for an asset that has not come yet, or whose sub-rental is over. */
  readonly takenBy: readonly StockWindow[];
}

type Assets = ReadonlyMap<string, readonly AssetPart[]>;

/** All assets that a stock names. None for bulk stock. */
function assetsOf({ owned, windows }: Stock, period: RentalPeriod): Assets {
  for (const window of windows) {
    refuseInvalidWindow(window);
  }
  if (typeof owned === 'number') {
    if (!(Number.isInteger(owned) && owned >= 0)) {
      throw new RangeError(`${owned} is not a number of units`);
    }
    return new Map();
  }
  const newRecord = (isOwned: boolean) => ({ isOwned, moves: [], visits: [], idles: [] });
  const records = new Map<string, AssetRecord>(owned.map((assetId) => [assetId, newRecord(true)]));
  for (const window of windows) {
    for (const assetId of window.assetIds) {
      const record = records.get(assetId) ?? newRecord(false);
      addTo(record, window);
      records.set(assetId, record);
    }
  }
  return new Map(
    [...records].map(([assetId, record]) => {
      const starts = record.moves.map(({ start }) => start);
      if (new Set(starts).size < starts.length) {
        throw new RangeError(`${assetId} has two transfers at the same instant`);
      }
      return [assetId, partsOf(record, period)];
    }),
  );
}

function addTo({ moves, visits, idles }: AssetRecord, window: StockWindow): void {
  switch (effect[window.kind]) {
    case 'arrives':
    case 'leaves':
      moves.push(window);
      break;
    case 'visits':
      visits.push(window);
      break;
    case 'idles':
      idles.push(window);
      break;
    case 'claims':
      // It says nothing about where the asset is.
      break;
  }
}

/** An instant at which an asset comes or goes. */
interface Change {
  readonly at: number;
  readonly isHere: boolean;
  /** Whether it was here until then, if nothing earlier is known. */
  readonly wasHere: boolean;
  /** The transfer that took it away. */
  readonly takenBy: StockWindow | null;
}

/**
 * The earliest first. At the same instant, a transfer comes after a sub-rental and decides. So one that
 * arrives when a sub-rental ends, or later, brings a unit that stays: the house has bought it.
 */
function changesOf({ isOwned, moves, visits: all }: AssetRecord): Change[] {
  const visits = all.filter(({ start, end }) => start < end);
  const inOrder = [...moves].sort((a, b) => a.start - b.start);
  /** What the stock lists is here without its sub-rental, but not while a transfer is still to bring it. */
  const staysAt = (instant: number) => {
    const next = inOrder.find(({ start }) => start >= instant);
    return isOwned && !(next && effect[next.kind] === 'arrives');
  };
  const changes = visits.map(
    ({ start }): Change => ({ at: start, isHere: true, wasHere: staysAt(start), takenBy: null }),
  );
  for (const { end } of visits) {
    // What belongs to the location stays, for example because it has bought the unit.
    if (!(staysAt(end) || visits.some((other) => contains(other, end)))) {
      changes.push({ at: end, isHere: false, wasHere: true, takenBy: null });
    }
  }
  for (const move of moves) {
    const isHere = effect[move.kind] === 'arrives';
    changes.push({ at: move.start, isHere, wasHere: !isHere, takenBy: isHere ? null : move });
  }
  changes.sort((a, b) => a.at - b.at);
  // Before a departure that comes first, it was here.
  let isHere = true;
  return changes.filter((change) => {
    // A transfer cannot take what is gone already, so it is not the reason. The end of a sub-rental is
    // one also for a unit that a transfer had taken before.
    const isNews = isHere || change.takenBy === null;
    isHere = change.isHere;
    return isNews;
  });
}

function partsOf(asset: AssetRecord, period: RentalPeriod): AssetPart[] {
  const changes = changesOf(asset);
  const instants = [
    ...changes.map(({ at }) => at),
    ...asset.idles.flatMap((w) => [w.start, w.end]),
  ];
  const starts = [
    ...new Set([period.start, ...instants.filter((i) => i > period.start && i < period.end)]),
  ].sort((a, b) => a - b);
  return starts.map((start, index) => {
    const last = changes.findLast(({ at }) => at <= start);
    const isHere = last?.isHere ?? changes[0]?.wasHere ?? asset.isOwned;
    const idles = asset.idles.filter((window) => contains(window, start));
    const taken = last?.takenBy ? [last.takenBy] : [];
    return {
      start,
      end: starts[index + 1] ?? period.end,
      units: isHere && idles.length === 0 ? 1 : 0,
      takenBy: isHere ? idles : taken,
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
  const period = blockedWindow(rental, buffers);
  const assets = assetsOf(stock, period);
  const steps = stepsOf(stock, assets, period);
  const available = lowestOf(steps);
  const windows = stock.windows.filter((window) => overlaps(window, period));
  const taken = takenOf(assets);
  const here = new Set(
    [...assets].filter(([, parts]) => parts.every(({ units }) => units === 1)).map(([id]) => id),
  );
  return {
    available,
    lowest: withCauses(
      steps.filter(({ free }) => free === available),
      windows.filter((window) => !comes(window)),
      (window, instant) =>
        effect[window.kind] === 'claims' ||
        nameless(window, stock) > 0 ||
        (taken.get(window) ?? []).some((part) => contains(part, instant)),
    ),
    freeAssets: typeof stock.owned === 'number' ? null : unclaimed(here, windows),
  };
}

function lowestOf(steps: readonly StockStep[]): number {
  return steps.reduce((least, { free }) => Math.min(least, free), Number.POSITIVE_INFINITY);
}

/** For each window, when it takes away a unit that has a name. */
function takenOf(assets: Assets): Map<StockWindow, AssetPart[]> {
  const taken = new Map<StockWindow, AssetPart[]>();
  for (const part of [...assets.values()].flat()) {
    for (const window of part.takenBy) {
      const parts = taken.get(window) ?? [];
      parts.push(part);
      taken.set(window, parts);
    }
  }
  return taken;
}

/**
 * Each step with everything that takes units away in it. Steps that follow each other with the same causes
 * are one.
 *
 * The time grows with the number of steps times the number of windows. For a period of 5,000 bookings
 * that follow each other without a gap it is about 50 ms, and for 10,000 about 200 to 240 ms. Many
 * windows of one asset cost the same way: 5,000 repairs of it in the period take 130 to 150 ms (doc 06,
 * follow-ups of M1).
 */
function withCauses(
  steps: readonly StockStep[],
  windows: readonly StockWindow[],
  takes: (window: StockWindow, instant: number) => boolean,
): Availability['lowest'] {
  const parts: { start: number; end: number; causes: StockWindow[] }[] = [];
  for (const { start, end } of steps) {
    const causes = windows.filter((window) => contains(window, start) && takes(window, start));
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

function unclaimed(here: ReadonlySet<string>, windows: readonly StockWindow[]): string[] {
  const claims = windows.filter(({ kind }) => effect[kind] === 'claims');
  const claimed = new Set(claims.flatMap(({ assetIds }) => assetIds));
  return [...here].filter((assetId) => !claimed.has(assetId));
}

function refuseInvalid({ start, end }: RentalPeriod): void {
  if (!(end > start)) {
    throw new RangeError('Availability needs a period that ends after its start');
  }
}

/** Such a window would be passed over without a word, and the answer be too high. */
function refuseInvalidWindow(window: StockWindow): void {
  const { id, kind, start, end, quantity, assetIds } = window;
  if (!(end >= start)) {
    throw new RangeError(`The window of ${id} ends before it starts`);
  }
  if (
    (effect[kind] === 'arrives' || effect[kind] === 'leaves') &&
    end !== Number.POSITIVE_INFINITY
  ) {
    throw new RangeError(`The transfer ${id} has an end. The way back is another transfer`);
  }
  if (!Number.isInteger(quantity) || quantity < Math.max(1, assetIds.length)) {
    throw new RangeError(`The window of ${id} has no valid number of units`);
  }
  if (new Set(assetIds).size < assetIds.length) {
    throw new RangeError(`The window of ${id} names an asset twice`);
  }
}

function contains({ start, end }: RentalPeriod, instant: number): boolean {
  return start <= instant && instant < end;
}

/** Two that only touch do not overlap, and one of no length overlaps nothing. */
function overlaps(a: RentalPeriod, b: RentalPeriod): boolean {
  return a.start < a.end && a.start < b.end && b.start < a.end;
}
