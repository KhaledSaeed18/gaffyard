/**
 * How fast the machine was that Lighthouse ran on (DEC-56). The gate prints this next to its results and
 * judges none of it: the processor is slowed down relative to the machine, so the same page has a longer
 * blocking time on a slower one.
 */
import type { Run } from './lighthouse.ts';

interface Machine {
  readonly cpu: string;
  readonly logicalProcessors: number;
}

/** A value that Lighthouse could not find is `null`. The times are in milliseconds, as slowed down. */
export interface HostSpeed {
  /** Lighthouse's own benchmark, before it slows the processor down. Higher is faster. */
  readonly benchmarkIndex: number;
  readonly cpuSlowdown: number | null;
  readonly mainThreadWork: number | null;
  /** Of those after the first paint (`max-potential-fid`). */
  readonly longestTask: number | null;
}

/** From `os.cpus()`, which has one entry for each logical processor. A core can have two. */
export function describeMachine(cpus: readonly { readonly model: string }[]): Machine {
  const models = new Set(cpus.map(({ model }) => model.trim()));
  return { cpu: [...models].join(', ') || 'unknown', logicalProcessors: cpus.length };
}

/** For a person: every run in one line of each value, as in the summary of the limits. */
export function hostSpeedSummary(speeds: readonly HostSpeed[]): string {
  const line = (name: string, values: readonly (number | null)[]) =>
    `  ${name}: ${values.map((value) => (value === null ? 'NaN' : Math.round(value))).join(', ')}`;
  return [
    line(
      'benchmark index of the host',
      speeds.map(({ benchmarkIndex }) => benchmarkIndex),
    ),
    // Not rounded: a slowdown need not be a whole number.
    `  processor slowdown: ${speeds.map(({ cpuSlowdown }) => cpuSlowdown ?? 'NaN').join(', ')}`,
    line(
      'main-thread work',
      speeds.map(({ mainThreadWork }) => mainThreadWork),
    ),
    line(
      'longest task',
      speeds.map(({ longestTask }) => longestTask),
    ),
  ].join('\n');
}

/**
 * For a script that compares the logs of many jobs: one line for each run, with everything in it, so that
 * a line can be read without the ones around it. The word in front is what to search for.
 */
export function runLines(
  page: string,
  machine: Machine,
  measured: readonly { readonly run: Run; readonly speed: HostSpeed }[],
): string[] {
  return measured.map(
    ({ run, speed }, index) =>
      `lighthouse-run ${JSON.stringify({ page, run: index + 1, ...machine, ...speed, ...run })}`,
  );
}
