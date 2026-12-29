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

/** What a page may miss until a day, by an entry in `lighthouse-exceptions.ts`. */
export interface PageException {
  readonly lifts: readonly (Category | Metric)[];
  /** The last day on which it holds, as `2027-03-31`. */
  readonly until: string;
  readonly hasEnded: boolean;
}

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
  /** The browser can write its port some time after it has started. This is the longest wait for it. */
  millisecondsForPort: 30_000,
  /**
   * Everything that Lighthouse is told about the phone. The network and the processor are its own
   * defaults for a phone, written out so that they are in the fixed list. The browser really is slowed
   * down (`devtools`). The other method, `simulate`, calculates from a fast run what a slow one would
   * be, and counts scripts as part of the first paint that do not hold it back.
   */
  phone: {
    formFactor: 'mobile',
    screenEmulation: {
      mobile: true,
      width: 412,
      height: 823,
      deviceScaleFactor: 1.75,
      disabled: false,
    },
    throttlingMethod: 'devtools',
    throttling: {
      requestLatencyMs: 562.5,
      downloadThroughputKbps: 1474.56,
      uploadThroughputKbps: 675,
      cpuSlowdownMultiplier: 4,
      // Only for the other method.
      rttMs: 150,
      throughputKbps: 1638.4,
    },
  },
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
  },
  /**
   * By tenant and path: every home page, the heavier shell in each language, the page for signing in,
   * and the first pages with data or a form. Those whose title comes with the data are not here yet
   * (DEC-56).
   */
  pages: {
    'northlight/en': 'public',
    'sahra/en': 'public',
    'sahra/ar': 'public',
    'northlight/en/ops': 'private',
    'sahra/ar/account': 'private',
    'northlight/en/sign-in': 'private',
    'sahra/ar/sign-in': 'private',
    'northlight/en/admin/locations': 'private',
    'sahra/ar/admin/locations': 'private',
    'northlight/en/admin/locations/new': 'private',
  },
} as const satisfies {
  readonly runs: number;
  readonly millisecondsForPort: number;
  readonly phone: object;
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

/**
 * Compares the medians of one page with its limits. The summary has every run, to see how they vary. A
 * value over a limit that an exception lifts is no problem, but it is never silent: it is in `excepted`.
 */
export function judge(
  page: string,
  runs: readonly Run[],
  { atLeast, atMost }: Limits,
  exception?: PageException,
): { readonly problems: string[]; readonly excepted: string[]; readonly summary: string } {
  const problems: string[] = [];
  const excepted: string[] = [];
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
      const missed = `${name} is ${round(middle)}, expected ${direction} ${limit}`;
      if (!exception?.lifts.some((lifted) => lifted === name)) {
        problems.push(`${page}: ${missed}`);
      } else if (exception.hasEnded) {
        problems.push(`${page}: ${missed} (its exception ended on ${exception.until}, DEC-56)`);
      } else {
        excepted.push(`excepted until ${exception.until}: ${missed}`);
      }
    }
  };
  for (const [name, limit] of Object.entries(atLeast)) {
    check(name, limit, true);
  }
  for (const [name, limit] of Object.entries(atMost)) {
    check(name, limit, false);
  }
  return { problems, excepted, summary: [page, ...summary].join('\n') };
}

/** The place of the run with the median of the performance scores, which shows what is typical. */
export function typicalRun(runs: readonly Run[]): number {
  const scores = runs.map(({ performance }) => performance ?? 0);
  return scores.indexOf(median(scores));
}

const round = (value: number | null | undefined) =>
  (value ?? Number.NaN).toFixed(3).replace(/\.?0+$/, '');
