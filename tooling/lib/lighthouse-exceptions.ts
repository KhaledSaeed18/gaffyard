import { lighthouseSettings } from './lighthouse.ts';

interface LighthouseException {
  /** What the page is measured at, by tenant and path, with `*` for the id of a record. */
  readonly page: string;
  readonly measured: string;
  readonly reason: string;
  /** The last day on which it holds. After it, `pnpm check` fails, and a person decides again. */
  readonly until: string;
}

const titleWithData =
  'The title is the name of the record, and only the browser has the records until the server reads the data (M8).';

/**
 * The pages that are known to miss the limits of the Lighthouse gate (DEC-56). A page is never missing
 * there without a word: it has an entry here, with a date. `lighthouse-exceptions.spec.ts` fails when an
 * entry is no longer needed.
 */
export const lighthouseExceptions: readonly LighthouseException[] = [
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

/** `today` as `2026-12-26`. */
export function exceptionProblems(
  exceptions: readonly LighthouseException[],
  today: string,
  gate: Readonly<Record<string, unknown>> = lighthouseSettings.pages,
): string[] {
  return exceptions.flatMap(({ page, until }) => {
    const problems: string[] = [];
    const isDate = /^\d{4}-\d{2}-\d{2}$/.test(until) && !Number.isNaN(Date.parse(until));
    if (!isDate) {
      problems.push(`${page}: "${until}" is no date`);
    } else if (today > until) {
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
