import { describe, expect, it } from 'vitest';
import { availabilityFor, type StockWindow, stockSteps, stockWindowKind } from './availability.ts';
import type { RentalPeriod } from './rental-period.ts';

/*
 * Each case starts from what happens, hour by hour: where every asset is, and what is wrong with it. The
 * windows that the engine gets are written down from that afterwards. So the count never has to work out
 * from windows where an asset is, which is what the engine does.
 */

const kind = stockWindowKind;
const hour = 3_600_000;
const forever = Number.POSITIVE_INFINITY;
/** Hours that are told, before and after all that is asked. */
const [firstHour, lastHour] = [-40, 130];
const everyHour = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);

/** The MINSTD generator: whole numbers below `limit` that are the same on every run. */
function generator(seed: number): (limit: number) => number {
  let state = seed;
  return (limit) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % limit;
  };
}

type Next = ReturnType<typeof generator>;

/** What happens to one asset. */
interface Story {
  readonly asset: string;
  /** Whether the stock lists it. */
  readonly isOwned: boolean;
  /** For each hour, whether it is at the location. */
  readonly isHere: Map<number, boolean>;
  /** For each hour in which a transfer is why it is away, that transfer. */
  readonly takenBy: Map<number, string>;
  readonly windows: StockWindow[];
}

function windowOf(
  id: string,
  windowKind: StockWindow['kind'],
  start: number,
  end: number,
  more: Partial<StockWindow> = {},
): StockWindow {
  const period = { start: start * hour, end: end * hour };
  return { id, kind: windowKind, quantity: 1, assetIds: [], ...period, ...more };
}

/** `count` different hours from `from` on and before `until`, the earliest first. */
function hoursBetween(next: Next, count: number, from: number, until: number): number[] {
  const all = new Set(Array.from({ length: count }, () => from + next(until - from)));
  return [...all].toSorted((a, b) => a - b);
}

/**
 * An asset of the house that goes to another location and comes back, up to four times. With `isMessy`,
 * some transfers are recorded again later, and a sub-rental of no length is among the records.
 */
function houseStory(next: Next, asset: string, isMessy: boolean): Story {
  const moves = hoursBetween(next, next(5), -30, 100);
  const story = emptyStory(asset, false);
  let isHere = next(2) === 0;
  // Without a transfer, only the stock says where it is. With one, the stock may be out of date.
  const isOwned = moves.length === 0 ? isHere : next(2) === 0;
  let takenBy = '';
  for (const now of everyHour) {
    if (moves.includes(now)) {
      isHere = !isHere;
      takenBy = isHere ? '' : `${asset} ${now}`;
      story.windows.push(
        windowOf(`${asset} ${now}`, isHere ? kind.transferIn : kind.transferOut, now, forever, {
          assetIds: [asset],
        }),
      );
    } else if (isMessy && story.windows.length > 0 && next(25) === 0) {
      const again = isHere ? kind.transferIn : kind.transferOut;
      story.windows.push(
        windowOf(`${asset} again ${now}`, again, now, forever, { assetIds: [asset] }),
      );
    }
    tell(story, now, isHere, takenBy);
  }
  if (isMessy) {
    story.windows.push(emptyVisit(next, asset));
  }
  return { ...story, isOwned };
}

function emptyVisit(next: Next, asset: string): StockWindow {
  const start = next(70) - 12;
  return windowOf(`${asset} nothing`, kind.subRental, start, start, { assetIds: [asset] });
}

/**
 * An asset of a supplier. It is here once or twice, and may be somewhere else for a part of that. A
 * transfer may also take it away when its time is over already.
 */
function visitorStory(next: Next, asset: string): Story {
  const story = emptyStory(asset, false);
  const visits = hoursBetween(next, 1 + next(2), -20, 60).map((start, index) => ({
    id: `${asset} visit ${index}`,
    start,
    end: start + 4 + next(50),
  }));
  let away: { from: number; until: number } | null = null;
  const [first] = visits;
  if (first && next(2) === 0) {
    const isLate = next(3) === 0;
    const from = isLate ? first.end + next(6) : first.start + 1 + next(2);
    away = { from, until: isLate || next(2) === 0 ? lastHour : from + 1 };
  }
  let isHere = false;
  let takenBy = '';
  for (const now of everyHour) {
    if (visits.some(({ start }) => start === now)) {
      [isHere, takenBy] = [true, ''];
    }
    if (now === away?.from) {
      [isHere, takenBy] = [false, `${asset} out`];
    }
    if (now === away?.until) {
      [isHere, takenBy] = [true, ''];
    }
    if (!visits.some(({ start, end }) => start <= now && now < end)) {
      [isHere, takenBy] = [false, ''];
    }
    tell(story, now, isHere, takenBy);
  }
  const assetIds = [asset];
  story.windows.push(
    ...visits.map(({ id, start, end }) => windowOf(id, kind.subRental, start, end, { assetIds })),
  );
  if (away) {
    story.windows.push(
      windowOf(`${asset} out`, kind.transferOut, away.from, forever, { assetIds }),
    );
    if (away.until < lastHour) {
      story.windows.push(
        windowOf(`${asset} back`, kind.transferIn, away.until, forever, { assetIds }),
      );
    }
  }
  story.windows.push(emptyVisit(next, asset));
  return story;
}

/** An asset that the house rented from a supplier and then bought. */
function boughtStory(next: Next, asset: string): Story {
  const story = emptyStory(asset, true);
  const assetIds = [asset];
  const leaves = next(2) === 0 ? next(100) : lastHour;
  story.windows.push(windowOf(`${asset} visit`, kind.subRental, firstHour, next(80), { assetIds }));
  if (leaves < lastHour) {
    story.windows.push(windowOf(`${asset} out`, kind.transferOut, leaves, forever, { assetIds }));
  }
  for (const now of everyHour) {
    tell(story, now, now < leaves, now < leaves ? '' : `${asset} out`);
  }
  return story;
}

/**
 * An asset that the house rented here, gave back, bought and then had sent here from somewhere else. The
 * stock may list it from the start. That says who owns it, and not where it is.
 */
function boughtElsewhereStory(next: Next, asset: string): Story {
  const story = emptyStory(asset, next(3) > 0);
  const assetIds = [asset];
  const start = next(60) - 20;
  const end = start + 1 + next(20);
  const arrives = end + next(20);
  const leaves = next(2) === 0 ? arrives + 1 + next(20) : lastHour;
  story.windows.push(
    windowOf(`${asset} visit`, kind.subRental, start, end, { assetIds }),
    windowOf(`${asset} in`, kind.transferIn, arrives, forever, { assetIds }),
  );
  if (leaves < lastHour) {
    story.windows.push(windowOf(`${asset} out`, kind.transferOut, leaves, forever, { assetIds }));
  }
  for (const now of everyHour) {
    const isHere = (now >= start && now < end) || (now >= arrives && now < leaves);
    tell(story, now, isHere, now >= leaves ? `${asset} out` : '');
  }
  return story;
}

/**
 * An asset that a transfer brought and another one took away, and that the house hired again later. It
 * stays after that only if the house owns it by then, which the stock says.
 */
function hiredAgainStory(next: Next, asset: string): Story {
  const story = emptyStory(asset, next(3) > 0);
  const assetIds = [asset];
  const arrives = next(40) - 25;
  const leaves = arrives + 1 + next(15);
  const start = leaves + 1 + next(15);
  const end = start + 1 + next(20);
  story.windows.push(
    windowOf(`${asset} in`, kind.transferIn, arrives, forever, { assetIds }),
    windowOf(`${asset} out`, kind.transferOut, leaves, forever, { assetIds }),
    windowOf(`${asset} again`, kind.subRental, start, end, { assetIds }),
  );
  for (const now of everyHour) {
    const isHere =
      (now >= arrives && now < leaves) || (now >= start && (now < end || story.isOwned));
    tell(story, now, isHere, now >= leaves && now < start ? `${asset} out` : '');
  }
  return story;
}

const supplierStories = [visitorStory, boughtStory, boughtElsewhereStory, hiredAgainStory];

function emptyStory(asset: string, isOwned: boolean): Story {
  return { asset, isOwned, isHere: new Map(), takenBy: new Map(), windows: [] };
}

function tell(story: Story, now: number, isHere: boolean, takenBy: string): void {
  story.isHere.set(now, isHere);
  if (takenBy !== '') {
    story.takenBy.set(now, takenBy);
  }
}

const idleKinds = [kind.quarantine, kind.repair, kind.inFixedKit, kind.inspectionOverdue];
const claimKinds = [kind.order, kind.quoteHold, kind.pendingLines];

/** Bookings, repairs and the like, some with names and some without. */
function otherWindows(next: Next, assets: readonly string[]): StockWindow[] {
  /** For each asset, the hours in which a customer has it: only one at a time. */
  const taken = new Set<string>();
  return Array.from({ length: next(9) }, (_, index) => {
    const start = next(70) - 12;
    const end = next(8) === 0 ? forever : start + next(30);
    const assetIds = assets.filter(() => next(4) === 0);
    const quantity = Math.max(1, assetIds.length + next(2));
    const window = { quantity, assetIds };
    if (next(2) === 0) {
      return windowOf(`w${index}`, idleKinds[next(4)] ?? kind.repair, start, end, window);
    }
    const hours = everyHour.filter((now) => now >= start && now < end);
    const handedOver = assetIds.filter(
      (asset) => next(2) === 0 && !hours.some((now) => taken.has(`${asset} ${now}`)),
    );
    for (const asset of handedOver) {
      for (const now of hours) {
        taken.add(`${asset} ${now}`);
      }
    }
    return windowOf(`w${index}`, claimKinds[next(3)] ?? kind.order, start, end, {
      ...window,
      handedOver,
    });
  });
}

/** Units without a name that come and go. */
function namelessWindows(next: Next): StockWindow[] {
  return Array.from({ length: next(3) }, (_, index) => {
    const start = next(70) - 12;
    const quantity = 1 + next(2);
    switch (next(3)) {
      case 0:
        return windowOf(`n${index}`, kind.transferIn, start, forever, { quantity });
      case 1:
        return windowOf(`n${index}`, kind.transferOut, start, forever, { quantity });
      default:
        return windowOf(`n${index}`, kind.subRental, start, start + next(40), { quantity });
    }
  });
}

function randomRental(next: Next) {
  const start = next(48);
  const length = 1 + next(24);
  const [before, after] = [next(4), next(4)];
  return {
    rental: { start: start * hour, end: (start + length) * hour },
    buffers: { beforeMinutes: 60 * before, afterMinutes: 60 * after },
    period: { start: (start - before) * hour, end: (start + length + after) * hour },
    asked: everyHour.filter((now) => now >= start - before && now < start + length + after),
  };
}

function covers(window: RentalPeriod, now: number): boolean {
  return window.start <= now * hour && now * hour < window.end;
}

function isOneOf(kinds: readonly string[]): (window: StockWindow) => boolean {
  return (window) => kinds.includes(window.kind);
}

const isClaim = isOneOf(claimKinds);
const isIdle = isOneOf(idleKinds);
const comes = isOneOf([kind.transferIn, kind.subRental]);

function sum(windows: readonly StockWindow[], units: (window: StockWindow) => number): number {
  return windows.reduce((total, window) => total + units(window), 0);
}

describe('against what happens hour by hour', () => {
  // Four times 500 cases, because a slow machine needs seconds for 2,000.
  const seeds = [20_261_227, 20_261_228, 20_261_229, 20_261_231];

  it.each(seeds)('tells the same story as 500 cases from %d', (seed) => {
    const next = generator(seed);
    let withSeveralMoves = 0;
    for (let run = 0; run < 500; run += 1) {
      const isBulk = run % 4 === 0;
      const bulk = isBulk ? next(6) : 0;
      const stories = isBulk
        ? []
        : [
            houseStory(next, 'a', next(2) === 0),
            houseStory(next, 'b', next(2) === 0),
            supplierStories[next(supplierStories.length)]?.(next, 'c') ?? visitorStory(next, 'c'),
          ];
      // `x` is an asset of which nothing is known but its name.
      const windows = [
        ...stories.flatMap((story) => story.windows),
        ...otherWindows(next, ['a', 'b', 'c', 'x']),
        ...namelessWindows(next),
      ];
      const owned = isBulk
        ? bulk
        : stories.filter(({ isOwned }) => isOwned).map(({ asset }) => asset);
      const { rental, buffers, period, asked } = randomRental(next);

      const isForRent = ({ asset, isHere }: Story, now: number) =>
        isHere.get(now) === true &&
        !windows.some((w) => isIdle(w) && covers(w, now) && w.assetIds.includes(asset));
      const withCustomer = (w: StockWindow) => (isBulk ? [] : (w.handedOver ?? []));
      const isFor = (asset: string, now: number) =>
        stories.some((story) => story.asset === asset && isForRent(story, now));
      const rest = (w: StockWindow) => (isBulk ? w.quantity : w.quantity - w.assetIds.length);
      const hours = asked.map((now) => {
        const current = windows.filter((w) => covers(w, now));
        const goes = current.filter((w) => !(isClaim(w) || comes(w)));
        const free =
          bulk +
          stories.filter((story) => isForRent(story, now)).length +
          sum(current.filter(comes), rest) -
          sum(goes, rest) -
          sum(
            current.filter(isClaim),
            // What the customer has and nobody could rent is not missing a second time.
            (w) => w.quantity - withCustomer(w).filter((asset) => !isFor(asset, now)).length,
          );
        const present = stories.filter(({ isHere }) => isHere.get(now)).map(({ asset }) => asset);
        // A customer who only has assets that are not here now has none of the units of this stock.
        const isHolding = (w: StockWindow) =>
          withCustomer(w).some((asset) => present.includes(asset)) ||
          withCustomer(w).length < w.quantity;
        const takers = stories.map(({ takenBy }) => takenBy.get(now));
        const causes = current.filter(
          (w) =>
            (isClaim(w) && isHolding(w)) ||
            (!comes(w) && rest(w) > 0) ||
            takers.includes(w.id) ||
            (isIdle(w) && w.assetIds.some((asset) => present.includes(asset))),
        );
        return { now, free, causes: causes.map(({ id }) => id) };
      });
      const least = Math.min(...hours.map(({ free }) => free));
      const unclaimed = stories.filter((story) =>
        asked.every(
          (now) =>
            isForRent(story, now) &&
            !windows.some((w) => isClaim(w) && covers(w, now) && w.assetIds.includes(story.asset)),
        ),
      );

      // The units that stay are put on a shelf, and those that go are taken from it: the worst case.
      const during = windows.filter((w) => asked.some((now) => covers(w, now)));
      const staying = stories.filter((story) => asked.every((now) => isForRent(story, now)));
      const always = during.filter((w) => comes(w) && asked.every((now) => covers(w, now)));
      const shelf = Array.from({ length: bulk + staying.length + sum(always, rest) }, () => 'unit');
      const going = sum(
        during.filter((w) => !(isClaim(w) || comes(w))),
        rest,
      );
      const isPossible = going <= shelf.length;
      for (let unit = 0; unit < going; unit += 1) {
        shelf.pop();
      }
      // Each booking gets the first unit that is not booked in any of its hours.
      const booked: Set<number>[] = [];
      for (const claim of during.filter(isClaim).toSorted((a, b) => a.start - b.start)) {
        const others = withCustomer(claim).filter(
          (asset) => !staying.some((story) => story.asset === asset),
        );
        const claimed = asked.filter((now) => covers(claim, now));
        for (let unit = others.length; unit < claim.quantity; unit += 1) {
          const isFree = (hoursOfUnit: Set<number>) => !claimed.some((now) => hoursOfUnit.has(now));
          let place = booked.find(isFree);
          if (!place) {
            place = new Set();
            booked.push(place);
          }
          for (const now of claimed) {
            place.add(now);
          }
        }
      }

      const label = `run ${run}`;
      const answer = availabilityFor({ owned, windows }, rental, buffers);
      const steps = stockSteps({ owned, windows }, period);
      expect(answer.freeThroughout, label).toBe(shelf.length - booked.length);
      if (isPossible) {
        expect(answer.freeThroughout, label).toBeLessThanOrEqual(answer.available);
      }
      for (const [index, part] of answer.lowest.entries()) {
        const before = answer.lowest[index - 1];
        if (before?.end === part.start) {
          expect(before.causes, label).not.toEqual(part.causes);
        }
      }
      // All hours in one comparison: one for each hour takes most of the time of the test.
      const given = {
        available: answer.available,
        freeAssets: answer.freeAssets?.toSorted() ?? null,
        hours: asked.map((now) => ({
          now,
          free: steps.filter((step) => covers(step, now)).map(({ free }) => free),
          causes: answer.lowest
            .filter((part) => covers(part, now))
            .map((part) => part.causes.map(({ id }) => id)),
        })),
      };
      expect(given, label).toEqual({
        available: least,
        freeAssets: isBulk ? null : unclaimed.map(({ asset }) => asset),
        hours: hours.map(({ now, free, causes }) => ({
          now,
          free: [free],
          causes: free === least ? [causes] : [],
        })),
      });
      withSeveralMoves += stories.some((story) => story.windows.length > 2) ? 1 : 0;
    }
    expect(withSeveralMoves).toBeGreaterThan(125);
  });

  it('gives the same number for the same units without their names, in 2,000 cases', () => {
    const next = generator(20_261_230);
    let compared = 0;
    for (let run = 0; run < 2_000; run += 1) {
      const houses = [houseStory(next, 'a', false), houseStory(next, 'b', false)];
      const visitor = visitorStory(next, 'c');
      const { rental, buffers, asked } = randomRental(next);
      // Without a name, only the caller can know that two sub-rentals are of one unit, or that a unit
      // that left early is not missing for ever.
      const visits = visitor.windows.filter(({ kind: some }) => some === kind.subRental);
      const isTwice = everyHour.some((now) => visits.filter((w) => covers(w, now)).length > 1);
      const [out, back] = [kind.transferOut, kind.transferIn].map((move) =>
        visitor.windows.find(({ kind: some }) => some === move),
      );
      const isGone = asked.some((now) => out && now * hour >= (visits[0]?.end ?? 0));
      if (isTwice || (isGone && !back)) {
        continue;
      }
      const claims = otherWindows(next, ['a', 'b', 'c'])
        .filter(isClaim)
        // Only a name can say that a customer has a unit that is not here any more.
        .map((claim) => ({ ...claim, handedOver: [] }));
      const windows = [...houses, visitor].flatMap((story) => story.windows).concat(claims);
      const named = {
        owned: houses.filter(({ isOwned }) => isOwned).map(({ asset }) => asset),
        windows,
      };
      const unnamed = {
        // Those that were here before the first of their transfers.
        owned: houses.filter(({ isHere }) => isHere.get(firstHour)).length,
        windows: windows.map((window) => ({ ...window, assetIds: [], handedOver: [] })),
      };
      expect(availabilityFor(named, rental, buffers).available, `run ${run}`).toBe(
        availabilityFor(unnamed, rental, buffers).available,
      );
      compared += 1;
    }
    expect(compared).toBeGreaterThan(1_000);
  });
});
