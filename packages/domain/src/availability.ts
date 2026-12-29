import { type Buffers, blockedWindow, type RentalPeriod } from './rental-period.ts';

/*
 * How many units of a model a location has free (doc 02, section 4).
 *
 * What only the caller can know, and must ensure:
 *
 * - All units and windows are of one model at one location.
 * - An order that is being changed is asked about without its own windows, but with the assets that its
 *   customer has got. A quote that becomes an order is asked about without its hold.
 * - A line of which some units are out, or back, is split.
 * - A quarantine and a repair are passed without an end. A unit that is cleared is left out.
 * - An order keeps the times that were agreed. When its units went out and came back is passed beside them,
 *   and only from that does the code know that they are not here.
 * - Assets that a customer has got are in `handedOver` of their order, also when they are back at the end
 *   of the rental. One that came back and has to be replaced is taken out of it, and so is one that has
 *   gone out again, with another order or in another line of the same one.
 * - Units without a name are passed for one reason at a time: not in quarantine or overdue while their
 *   order still counts them. Those that a transfer has brought or taken are either in `owned` or in the
 *   window of the transfer, and the sub-rental of one that leaves early ends then.
 * - A unit of a supplier that moves to another location is passed there as a sub-rental from its arrival
 *   to its end, and not as a transfer, which would bring it for good. One that would arrive at the end or
 *   later is not passed.
 * - `owned` lists a unit of a supplier only when the house owns it, and not before its first hire. If it is
 *   listed and leaves during that hire, it counts as here before the hire too.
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
  /** A mandatory inspection that is overdue now. `inspectionsFor` makes these windows. */
  inspectionOverdue: 'inspection_overdue',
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
   * asset that is not for rent for two reasons at once is missing once. Of units without a name nobody
   * can tell, so each window counts.
   */
  readonly assetIds: readonly string[];
  /**
   * Of a claim: those of the assets that the customer has got and needs no other for. When such an asset
   * is not for rent any more, it is missing once. For any other, the claim needs a unit in its place.
   */
  readonly handedOver?: readonly string[];
  /** Of a claim: nobody waits for its units, because the customer has them or the rental is over. */
  readonly isServed?: boolean;
}

/** A customer's claim on stock. It is no `StockWindow`: its buffers and its expiry still count. */
export type Reservation = Omit<StockWindow, 'kind' | 'start' | 'end' | 'isServed'> & {
  /** As agreed, also when the units went out or came back at another time. */
  readonly rental: RentalPeriod;
} & (
    | {
        readonly kind: 'order';
        /** When all of its units went to the customer. A line that is partly out is split. */
        readonly wentOutAt?: number;
        /** When all of them were back. A line that is partly back is split. */
        readonly cameBackAt?: number;
        readonly expiresAt?: never;
      }
    | {
        /** What a customer takes away is an order, or it would expire with the units still out. */
        readonly kind: 'quote_hold' | 'pending_lines';
        readonly wentOutAt?: never;
        readonly cameBackAt?: never;
        /** From then on it claims nothing. */
        readonly expiresAt: number;
      }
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
    .map((reservation) => {
      const { id, kind, quantity, assetIds, handedOver = [], rental, wentOutAt } = reservation;
      const isServed = wentOutAt !== undefined || rental.end <= now;
      const window = { id, kind, quantity, assetIds, handedOver, isServed };
      return { ...window, ...realWindow(reservation, buffers, now) };
    });
}

/** Whether the units are with the customer now. */
export function isOut({ wentOutAt, cameBackAt }: Pick<Reservation, RealTimes>): boolean {
  return wentOutAt !== undefined && cameBackAt === undefined;
}

type RealTimes = 'wentOutAt' | 'cameBackAt';

/**
 * What a reservation blocks, by what has really happened (doc 02, section 4, rule 4): from the pickup, if
 * that was before the agreed start, until the return plus the buffer. As long as the units are out, that is
 * now plus the buffer, or later as agreed.
 */
export function realWindow(
  { id, rental, wentOutAt, cameBackAt }: Pick<Reservation, 'id' | 'rental' | RealTimes>,
  buffers: Buffers,
  now: number,
): RentalPeriod {
  const agreed = blockedWindow(rental, buffers);
  if (wentOutAt === undefined && cameBackAt === undefined) {
    return agreed;
  }
  // Not `>`, which a value that is no number would pass.
  if (
    !(wentOutAt !== undefined && wentOutAt <= (cameBackAt ?? now) && (cameBackAt ?? now) <= now)
  ) {
    throw new RangeError(`The units of ${id} went out before they came back, and both before now`);
  }
  const start = Math.min(agreed.start, wentOutAt);
  const buffer = buffers.afterMinutes * 60_000;
  return cameBackAt === undefined
    ? // What is out at this moment is not here at this moment, also without a buffer.
      { start, end: Math.max(agreed.end, now + buffer, now + 1) }
    : { start, end: cameBackAt + buffer };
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
export function stockSteps(stock: Stock, period: RentalPeriod, inHand?: InHand): StockStep[] {
  refuseInvalid(period);
  return stepsOf(stock, assetsOf(stock, period, inHand), period);
}

/**
 * What the customer of an order has got, when that order is changed. It needs no other asset in the place
 * of one of these that is not for rent any more, as long as the house still has it to give. At the times
 * that the order had already, it does not matter what became of the asset.
 */
export interface InHand {
  readonly assetIds: readonly string[];
  /** What the order blocked until now. */
  readonly had: RentalPeriod;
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
  for (const { parts, holders } of assets.values()) {
    for (const part of parts) {
      units.push(part);
      // Where the asset is missing already, the claim takes no other.
      for (const { start, end } of part.units === 0 ? holders : []) {
        units.push({ start: Math.max(start, part.start), end: Math.min(end, part.end), units: 1 });
      }
    }
  }
  return addUp(units, period);
}

/** The sum of all units at each moment of the period, whatever comes before and after it. */
function addUp(all: readonly UnitsForATime[], period: RentalPeriod): StockStep[] {
  let free = 0;
  const changes = new Map<number, number>();
  const change = (instant: number, units: number) => {
    changes.set(instant, (changes.get(instant) ?? 0) + units);
  };
  for (const { start, end, units } of all.filter((some) => overlaps(some, period))) {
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

export function isClaim({ kind }: StockWindow): boolean {
  return effect[kind] === 'claims';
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
  /** The claims that have it handed over. */
  readonly holders: StockWindow[];
}

/** A part of the period, with 1 when the asset is here and for rent, and 0 when not. */
interface AssetPart extends UnitsForATime {
  readonly isHere: boolean;
  /** Why it is 0. Empty for an asset that has not come yet, or whose sub-rental is over. */
  readonly takenBy: readonly StockWindow[];
}

interface Asset {
  readonly parts: readonly AssetPart[];
  readonly holders: readonly StockWindow[];
}

type Assets = ReadonlyMap<string, Asset>;

/** All assets that a stock names. None for bulk stock. */
function assetsOf({ owned, windows }: Stock, period: RentalPeriod, inHand?: InHand): Assets {
  for (const window of windows) {
    refuseInvalidWindow(window);
  }
  if (typeof owned === 'number') {
    if (!(Number.isInteger(owned) && owned >= 0)) {
      throw new RangeError(`${owned} is not a number of units`);
    }
    return new Map();
  }
  const newRecord = (isOwned: boolean) => ({
    isOwned,
    moves: [],
    visits: [],
    idles: [],
    holders: [],
  });
  const records = new Map<string, AssetRecord>(owned.map((assetId) => [assetId, newRecord(true)]));
  for (const window of windows) {
    for (const assetId of window.assetIds) {
      const record = records.get(assetId) ?? newRecord(false);
      addTo(record, window, assetId);
      records.set(assetId, record);
    }
  }
  for (const assetId of inHand?.assetIds ?? []) {
    // Also one that the stock does not know.
    records.set(assetId, records.get(assetId) ?? newRecord(false));
  }
  return new Map(
    [...records].map(([assetId, record]) => {
      const starts = record.moves.map(({ start }) => start);
      if (new Set(starts).size < starts.length) {
        throw new RangeError(`${assetId} has two transfers at the same instant`);
      }
      // Only those that matter for the answer: an old record that is wrong must not make it impossible.
      const holders = record.holders
        .filter((window) => overlaps(window, period))
        .sort((one, two) => one.start - two.start);
      const had = inHand?.assetIds.includes(assetId) ? inHand.had : null;
      const isHeldTwice = holders.some(({ start }, i) => start < (holders[i - 1]?.end ?? start));
      if (isHeldTwice || (had && holders.length > 0)) {
        throw new RangeError(`${assetId} is handed over to two claims at once`);
      }
      return [assetId, { parts: partsOf(record, period, had), holders }];
    }),
  );
}

function addTo(record: AssetRecord, window: StockWindow, assetId: string): void {
  const { moves, visits, idles, holders } = record;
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
      if (window.handedOver?.includes(assetId)) {
        holders.push(window);
      }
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

/** `had` is when the order that is asked about had the asset already, if its customer has got it. */
function partsOf(asset: AssetRecord, period: RentalPeriod, had: RentalPeriod | null): AssetPart[] {
  const changes = changesOf(asset);
  const instants = [
    ...changes.map(({ at }) => at),
    ...[...asset.idles, ...(had ? [had] : [])].flatMap(({ start, end }) => [start, end]),
  ];
  const starts = [
    ...new Set([period.start, ...instants.filter((i) => i > period.start && i < period.end)]),
  ].sort((a, b) => a - b);
  return starts.map((start, index) => {
    const last = changes.findLast(({ at }) => at <= start);
    const isHere = last?.isHere ?? changes[0]?.wasHere ?? asset.isOwned;
    const idles = asset.idles.filter((window) => contains(window, start));
    const taken = last?.takenBy ? [last.takenBy] : [];
    const step = { start, end: starts[index + 1] ?? period.end, isHere };
    if (had && (isHere || contains(had, start))) {
      return { ...step, units: 1, takenBy: [] };
    }
    const units = isHere && idles.length === 0 ? 1 : 0;
    return { ...step, units, takenBy: isHere ? idles : taken };
  });
}

export interface Availability {
  /** The lowest number of free units at any moment: units, whichever they are. */
  readonly available: number;
  /**
   * When it is that low, and everything that takes units away then. An asset that is here, not for rent
   * and with a customer has two reasons, and is one unit less.
   */
  readonly lowest: readonly (RentalPeriod & { readonly causes: readonly StockWindow[] })[];
  /**
   * The units that are here and for rent for the whole time, less the most that is claimed at one moment
   * of it. With fewer than a booking needs, it may have to change units on the way, although enough are
   * `available`. Below zero when even the others do not have enough of them.
   */
  readonly freeThroughout: number;
  /**
   * The assets that are here and unclaimed for the whole time, or `null` for bulk stock. There can be
   * fewer than `freeThroughout`. Then staff can move another booking to another asset.
   */
  readonly freeAssets: readonly string[] | null;
}

/**
 * What a new booking can get. Its own buffers need units too, so the answer is for both. For an order that
 * is changed, `inHand` is what its customer has got. The hours before `now` are over, and need nothing.
 */
export function availabilityFor(
  stock: Stock,
  rental: RentalPeriod,
  buffers: Buffers,
  { now, inHand }: { now?: number | undefined; inHand?: InHand | undefined } = {},
): Availability {
  const period = fromNow(blockedWindow(rental, buffers), now);
  refuseInvalid(period);
  const assets = assetsOf(stock, period, inHand);
  const steps = stepsOf(stock, assets, period);
  const available = lowestOf(steps);
  const windows = stock.windows.filter((window) => overlaps(window, period));
  const taken = partsBy(assets, (_asset, { takenBy }) => takenBy);
  // What a customer has and is not here, for example because its sub-rental is over, is no unit less.
  const elsewhere = partsBy(assets, ({ holders }, { isHere }) => (isHere ? [] : holders));
  const here = new Set(
    [...assets]
      .filter(([, { parts }]) => parts.every(({ units }) => units === 1))
      .map(([id]) => id),
  );
  return {
    available,
    lowest: withCauses(
      steps.filter(({ free }) => free === available),
      windows.filter((window) => !comes(window)),
      (window, instant) =>
        effect[window.kind] === 'claims'
          ? window.quantity > (elsewhere.get(window) ?? []).filter(isAt(instant)).length
          : nameless(window, stock) > 0 || (taken.get(window) ?? []).some(isAt(instant)),
    ),
    freeThroughout: freeThroughout({ ...stock, windows }, assets, period),
    freeAssets: typeof stock.owned === 'number' ? null : unclaimed(here, windows),
  };
}

/** What is left of a period. It ends before it starts when all of it is over. */
export function fromNow(
  { start, end }: RentalPeriod,
  now = Number.NEGATIVE_INFINITY,
): RentalPeriod {
  return { start: Math.max(start, now), end };
}

/** Without a step, there is no end to it. */
export function lowestOf(steps: readonly StockStep[]): number {
  return steps.reduce((least, { free }) => Math.min(least, free), Number.POSITIVE_INFINITY);
}

/** `windows` are those in the period. */
function freeThroughout({ owned, windows }: Stock, assets: Assets, period: RentalPeriod): number {
  let units = typeof owned === 'number' ? owned : 0;
  const claims: UnitsForATime[] = [];
  for (const { parts, holders } of assets.values()) {
    if (parts.every((part) => part.units === 1)) {
      units += 1;
    } else {
      // Its holder needs none of the units that stay.
      for (const { start, end } of holders) {
        claims.push({ start, end, units: 1 });
      }
    }
  }
  for (const window of windows) {
    const { start, end, quantity } = window;
    if (effect[window.kind] === 'claims') {
      claims.push({ start, end, units: -quantity });
    } else if (!comes(window)) {
      // Nobody can tell which unit goes. It may be one that would have stayed.
      units -= nameless(window, { owned, windows });
    } else if (start <= period.start && end >= period.end) {
      units += nameless(window, { owned, windows });
    }
  }
  return Math.max(0, units) + lowestOf(addUp(claims, period));
}

/** For each window, the parts of the assets for which `windowsOf` names it. */
function partsBy(
  assets: Assets,
  windowsOf: (asset: Asset, part: AssetPart) => readonly StockWindow[],
): Map<StockWindow, AssetPart[]> {
  const byWindow = new Map<StockWindow, AssetPart[]>();
  for (const asset of assets.values()) {
    for (const part of asset.parts) {
      for (const window of windowsOf(asset, part)) {
        const parts = byWindow.get(window) ?? [];
        parts.push(part);
        byWindow.set(window, parts);
      }
    }
  }
  return byWindow;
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
export function refuseInvalidWindow(window: StockWindow): void {
  const { id, kind, start, end, quantity, assetIds, handedOver = [] } = window;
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
  if (new Set(assetIds).size < assetIds.length || new Set(handedOver).size < handedOver.length) {
    throw new RangeError(`The window of ${id} names an asset twice`);
  }
  if (handedOver.some((assetId) => effect[kind] !== 'claims' || !assetIds.includes(assetId))) {
    throw new RangeError(`The window of ${id} has handed over an asset that it does not claim`);
  }
}

function contains({ start, end }: RentalPeriod, instant: number): boolean {
  return start <= instant && instant < end;
}

function isAt(instant: number): (period: RentalPeriod) => boolean {
  return (period) => contains(period, instant);
}

/** Two that only touch do not overlap, and one of no length overlaps nothing. */
export function overlaps(a: RentalPeriod, b: RentalPeriod): boolean {
  return a.start < a.end && a.start < b.end && b.start < a.end;
}
