import { lighthouseSettings, type PageException } from './lighthouse.ts';

/**
 * The exceptions from the Lighthouse gate (DEC-56), each with its last day. `gate-settings.ts` has both
 * lists a second time, so that a new entry, a wider one or another date changes both files.
 */
interface LiftedLimits {
  /** Pages of the gate, as they are named there. */
  readonly pages: readonly string[];
  /** What the pages may miss until the last day. Every other limit stays. */
  readonly lifts: PageException['lifts'];
  readonly reason: string;
  readonly until: string;
}

/** Pages that the gate measures on every run, and that may miss a named limit for a time. */
export const liftedLimits: readonly LiftedLimits[] = [
  {
    pages: [
      'northlight/en/admin/locations',
      'sahra/ar/admin/locations',
      'northlight/en/admin/locations/new',
    ],
    lifts: ['performance', 'total-blocking-time'],
    reason:
      'The shell of the staff areas alone is about 1.5 s of work for the main thread. Allowed by the owner on 2026-12-27 until it is lighter.',
    until: '2027-03-31',
  },
];

interface UnmeasuredPage {
  /** By tenant and path, with `*` for the id of a record. */
  readonly page: string;
  readonly measured: string;
  readonly reason: string;
  /** The last day on which it holds. After it, `pnpm check` fails, and a person decides again. */
  readonly until: string;
}

const titleWithData =
  'The title is the name of the record, and only the browser has the records until the server reads the data (M8).';

/**
 * Pages that were measured, miss the limits, and are not in the gate for that reason. This is no list of
 * all pages outside the gate: others, such as `/admin`, are in neither, and nothing checks that.
 * `lighthouse-exceptions.spec.ts` fails when an entry is no longer needed. The dates were chosen by the
 * author, and the owner was informed.
 */
export const unmeasuredPages: readonly UnmeasuredPage[] = [
  {
    page: 'northlight/en/admin/locations/*',
    measured: 'performance 0.65, LCP 11 to 12 s',
    reason: titleWithData,
    until: '2027-03-31',
  },
  {
    page: 'northlight/en/admin/locations/*/edit',
    measured: 'performance 0.65, LCP 11 to 12 s',
    reason: titleWithData,
    until: '2027-03-31',
  },
];

/** The last day counts to its end, in UTC, so that it is the same moment on every computer. */
function hasEnded(until: string, now: Date): boolean {
  return now.toISOString().slice(0, 10) > until;
}

function dateProblems(page: string, until: string): string[] {
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(until) && !Number.isNaN(Date.parse(until));
  return isDate ? [] : [`${page}: "${until}" is no date`];
}

/** What a page of the gate may miss, for `judge`. An exception that has ended is still named there. */
export function exceptionFor(
  page: string,
  now: Date,
  exceptions = liftedLimits,
): PageException | undefined {
  const exception = exceptions.find(({ pages }) => pages.includes(page));
  return (
    exception && {
      lifts: exception.lifts,
      until: exception.until,
      hasEnded: hasEnded(exception.until, now),
    }
  );
}

export function liftedLimitProblems(
  exceptions = liftedLimits,
  gate: Readonly<Record<string, unknown>> = lighthouseSettings.pages,
): string[] {
  return exceptions.flatMap(({ pages, until }) =>
    pages.flatMap((page) => [
      ...dateProblems(page, until),
      ...(Object.hasOwn(gate, page)
        ? []
        : [`${page}: is not in the Lighthouse gate, so take its exception away (DEC-56)`]),
    ]),
  );
}

export function unmeasuredPageProblems(
  exceptions: readonly UnmeasuredPage[],
  now: Date,
  gate: Readonly<Record<string, unknown>> = lighthouseSettings.pages,
): string[] {
  return exceptions.flatMap(({ page, until }) => {
    const problems = dateProblems(page, until);
    if (problems.length === 0 && hasEnded(until, now)) {
      problems.push(
        `${page}: the exception ended on ${until}. Put the page into the gate, or let a person decide on a new date (DEC-56)`,
      );
    }
    const isInGate = Object.keys(gate).some((measured) => isSamePage(page, measured));
    if (isInGate) {
      problems.push(`${page}: is in the gate now, so take its exception away`);
    }
    return problems;
  });
}

function isSamePage(exception: string, measured: string): boolean {
  const parts = exception.split('/');
  const others = measured.split('/');
  return (
    parts.length === others.length &&
    parts.every(
      (part, index) => part === others[index] || (part === '*' && others[index] !== 'new'),
    )
  );
}
