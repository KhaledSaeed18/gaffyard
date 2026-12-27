import { describe, expect, it } from 'vitest';
import { type StockWindow, stockSteps, stockWindowKind } from './availability.ts';
import { availabilityOfLines, type DemandLine, type ItemAnswer } from './demand.ts';
import { decideLines, overbookingPolicy, stockDecision, stockReason } from './overbooking.ts';
import { blockedWindow } from './rental-period.ts';

const { prevent, allowWithWarning } = overbookingPolicy;
const { confirm, confirmWithShortage, refuse } = stockDecision;
const { shortage, overbookingNotAllowed, tooFewFreeAssets } = stockReason;
const noLimits = new Map<string, number>();

/** What an order needs of an item and what there is, as `availabilityOfLines` answers. */
function answer(
  itemId: string,
  quantity: number,
  available: number,
  more: { lineIds?: string[]; freeAssets?: string[] } = {},
): ItemAnswer {
  const { lineIds = ['line'], freeAssets = null } = more;
  return { itemId, quantity, lineIds, availability: { available, lowest: [], freeAssets } };
}

describe('decideLines (the worked examples of doc 02)', () => {
  it.each([
    { name: 'enough', needed: 2, free: 2, policy: prevent, limit: null, decision: confirm },
    {
      name: 'one short, prevented',
      needed: 3,
      free: 2,
      policy: prevent,
      limit: null,
      decision: refuse,
    },
    {
      name: 'one short, limit 1',
      needed: 3,
      free: 2,
      policy: prevent,
      limit: 1,
      decision: confirmWithShortage,
    },
    { name: 'two short, limit 1', needed: 4, free: 2, policy: prevent, limit: 1, decision: refuse },
    {
      name: 'four short, allowed with a warning',
      needed: 6,
      free: 2,
      policy: allowWithWarning,
      limit: null,
      decision: confirmWithShortage,
    },
    {
      name: 'four short, allowed with a warning, limit 1',
      needed: 6,
      free: 2,
      policy: allowWithWarning,
      limit: 1,
      decision: refuse,
    },
    {
      name: 'overbooked by one before, limit 1',
      needed: 1,
      free: -1,
      policy: prevent,
      limit: 1,
      decision: refuse,
    },
  ])('$name', ({ needed, free, policy, limit, decision }) => {
    const limits = limit === null ? noLimits : new Map([['lens', limit]]);
    const code = decision === refuse ? overbookingNotAllowed : shortage;
    expect(decideLines([answer('lens', needed, free)], policy, limits)).toEqual([
      {
        lineId: 'line',
        decision,
        reasons: decision === confirm ? [] : [{ code, itemId: 'lens', missing: needed - free }],
      },
    ]);
  });

  it('gives each line the reasons of what it needs, and the worst one decides', () => {
    const answers = [
      answer('camera', 2, 1, { lineIds: ['kits'] }),
      answer('lens', 9, 7, { lineIds: ['kits', 'lenses'] }),
      answer('light', 1, 5, { lineIds: ['lights'] }),
    ];
    const camera = { code: overbookingNotAllowed, itemId: 'camera', missing: 1 };
    const lens = { code: shortage, itemId: 'lens', missing: 2 };
    expect(decideLines(answers, prevent, new Map([['lens', 2]]))).toEqual([
      { lineId: 'kits', decision: refuse, reasons: [camera, lens] },
      { lineId: 'lenses', decision: confirmWithShortage, reasons: [lens] },
      { lineId: 'lights', decision: confirm, reasons: [] },
    ]);
  });

  it('warns when fewer assets are free all the time than are needed', () => {
    const decide = (freeAssets: string[], available = 2) =>
      decideLines([answer('camera', 2, available, { freeAssets })], prevent, noLimits);
    expect(decide(['a'])).toEqual([
      {
        lineId: 'line',
        decision: confirm,
        reasons: [{ code: tooFewFreeAssets, itemId: 'camera', missing: 1 }],
      },
    ]);
    expect(decide(['a', 'b'])).toMatchObject([{ decision: confirm, reasons: [] }]);
    // With a shortage, the shortage is the news.
    expect(decide(['a'], 1)).toMatchObject([
      { decision: refuse, reasons: [{ code: overbookingNotAllowed }] },
    ]);
  });
});

describe('against a slow count', () => {
  it('leaves no hour with more promised than is allowed, and refuses only what would, in 600 cases', () => {
    const hour = 3_600_000;
    let state = 20_261_229;
    const next = (limit: number) => {
      state = (state * 48_271) % 2_147_483_647;
      return state % limit;
    };
    const seen = new Set<string>();
    for (let run = 0; run < 600; run += 1) {
      const windows = Array.from({ length: next(5) }, (_, index): StockWindow => {
        const start = next(40);
        return {
          id: `w${index}`,
          kind: stockWindowKind.order,
          quantity: 1 + next(2),
          assetIds: [],
          start: start * hour,
          end: (start + 1 + next(20)) * hour,
        };
      });
      const stock = { owned: next(8), windows };
      const start = next(30);
      const rental = { start: start * hour, end: (start + 1 + next(24)) * hour };
      const buffers = { beforeMinutes: 60 * next(3), afterMinutes: 60 * next(3) };
      const lines: DemandLine[] = [
        { id: 'kits', quantity: 1 + next(2), components: [{ itemId: 'lens', quantityPerKit: 2 }] },
        { id: 'lenses', quantity: 1 + next(2), itemId: 'lens', accessories: [] },
      ];
      const answers = availabilityOfLines(lines, new Map([['lens', { stock, buffers }]]), rental);
      const limit = next(2) === 0 ? null : next(4);
      const policy = next(2) === 0 ? prevent : allowWithWarning;
      const limits = limit === null ? noLimits : new Map([['lens', limit]]);
      const [first, second] = decideLines(answers, policy, limits);

      // The order is entered, whatever the decision, and every hour is looked at.
      const needed = 2 * (lines[0]?.quantity ?? 0) + (lines[1]?.quantity ?? 0);
      const entered = { ...blockedWindow(rental, buffers) };
      let least = Number.POSITIVE_INFINITY;
      for (let instant = entered.start; instant < entered.end; instant += hour) {
        const promised = windows.filter((w) => w.start <= instant && instant < w.end);
        const taken = promised.reduce((sum, w) => sum + w.quantity, needed);
        least = Math.min(least, stock.owned - taken);
      }
      const allowed = limit ?? (policy === allowWithWarning ? Number.POSITIVE_INFINITY : 0);
      let expected: string = refuse;
      if (least >= 0) {
        expected = confirm;
      } else if (least + allowed >= 0) {
        expected = confirmWithShortage;
      }
      const label = `run ${run}`;
      expect(first?.decision, label).toBe(expected);
      expect(second?.decision, label).toBe(expected);
      expect(
        first?.reasons.map(({ missing }) => missing),
        label,
      ).toEqual(least < 0 ? [-least] : []);
      // And the engine sees the same once the order is one of the windows.
      const after = [
        ...windows,
        { ...entered, id: 'new', kind: stockWindowKind.order, quantity: needed, assetIds: [] },
      ];
      const steps = stockSteps({ owned: stock.owned, windows: after }, entered);
      expect(Math.min(...steps.map(({ free }) => free)), label).toBe(least);
      seen.add(expected);
    }
    expect(seen.size).toBe(3);
  });
});
