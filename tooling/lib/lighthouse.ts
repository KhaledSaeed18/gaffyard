/**
 * What the Lighthouse gate measures, and how it judges the result (rule P1, DEC-56). The settings are
 * decisions: `gate-settings.ts` has them a second time, so that a change of one changes both files.
 */
interface Limits {
  /** The least a score may be, from 0 to 1. */
  readonly atLeast: Readonly<Partial<Record<Category, number>>>;
  /** The most a measurement may be, in milliseconds, or without a unit for the layout shift. */
  readonly atMost: Readonly<Record<Metric, number>>;
}

export type Category = 'performance' | 'accessibility' | 'best-practices' | 'seo';
export type Metric = 'largest-contentful-paint' | 'total-blocking-time' | 'cumulative-layout-shift';

/** One run on one page. A value that Lighthouse could not find is `null`. */
export type Run = Readonly<Partial<Record<Category | Metric, number | null>>>;

const paint: Limits['atMost'] = {
  'largest-contentful-paint': 2500,
  'total-blocking-time': 300,
  'cumulative-layout-shift': 0.1,
};

export const lighthouseSettings = {
  /** Odd, so that the median is one of the runs. */
  runs: 3,
  /**
   * The browser really is slowed down. The other method, `simulate`, calculates from a fast run what a
   * slow one would be, and counts scripts as part of the first paint that do not hold it back.
   */
  throttling: 'devtools',
  limits: {
    public: {
      atLeast: { performance: 0.9, accessibility: 1, 'best-practices': 1, seo: 1 },
      atMost: paint,
    },
    // Not for search engines, which is what the score for them would complain about.
    private: {
      atLeast: { performance: 0.85, accessibility: 1, 'best-practices': 1 },
      atMost: paint,
    },
    /*
     * The groups below have looser limits because of a known defect (DEC-56): where the colour mode is
     * not "system", React renders the page again when the last script has arrived. That blocks for
     * longer, above all in Arabic, and on some pages it moves the LCP over the 2.5 seconds of rule P1.
     */
    publicInArabic: {
      atLeast: { performance: 0.8, accessibility: 1, 'best-practices': 1, seo: 1 },
      atMost: { ...paint, 'total-blocking-time': 500 },
    },
    publicInOtherMode: {
      atLeast: { performance: 0.6, accessibility: 1, 'best-practices': 1, seo: 1 },
      atMost: { ...paint, 'largest-contentful-paint': 8000, 'total-blocking-time': 500 },
    },
    privateInOtherMode: {
      atLeast: { performance: 0.6, accessibility: 1, 'best-practices': 1 },
      atMost: { ...paint, 'largest-contentful-paint': 8000, 'total-blocking-time': 500 },
    },
  },
  /** By tenant and path: every home page, and the heavier shell in each language. */
  pages: {
    'northlight/en': 'public',
    'sahra/en': 'publicInOtherMode',
    'sahra/ar': 'publicInArabic',
    'northlight/en/ops': 'private',
    'sahra/ar/account': 'privateInOtherMode',
  },
} as const satisfies {
  readonly runs: number;
  readonly throttling: string;
  readonly limits: Readonly<Record<string, Limits>>;
  readonly pages: Readonly<Record<string, string>>;
};

/** The middle one of an odd number of values, so one unlucky run changes nothing. */
function median(values: readonly number[]): number {
  const middle = values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
  if (middle === undefined) {
    throw new Error('There is no median of nothing');
  }
  return middle;
}

/** Compares the medians of one page with its limits. The summary has every run, to see how they vary. */
export function judge(
  page: string,
  runs: readonly Run[],
  { atLeast, atMost }: Limits,
): { readonly problems: string[]; readonly summary: string } {
  const problems: string[] = [];
  const summary: string[] = [];
  const check = (name: string, limit: number, isLeast: boolean) => {
    const values = runs.map((run) => new Map(Object.entries(run)).get(name));
    const found = values.filter((value) => typeof value === 'number');
    summary.push(`  ${name}: ${values.map((value) => round(value)).join(', ')} (limit ${limit})`);
    if (found.length < runs.length || found.length === 0) {
      problems.push(`${page}: ${name} was not measured in every run`);
      return;
    }
    const middle = median(found);
    if (isLeast ? middle < limit : middle > limit) {
      const direction = isLeast ? 'at least' : 'at most';
      problems.push(`${page}: ${name} is ${round(middle)}, expected ${direction} ${limit}`);
    }
  };
  for (const [name, limit] of Object.entries(atLeast)) {
    check(name, limit, true);
  }
  for (const [name, limit] of Object.entries(atMost)) {
    check(name, limit, false);
  }
  return { problems, summary: [page, ...summary].join('\n') };
}

const round = (value: number | null | undefined) =>
  (value ?? Number.NaN).toFixed(3).replace(/\.?0+$/, '');
