import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { uncomparedPictures } from '../../../tooling/visual/guards.ts';

/** The visual suite adds an annotation of this type after each comparison. */
export const comparedPicture = 'compared picture';

/**
 * Fails a run of all tests that did not compare every picture. A filter in the configuration, a shorter
 * list in the suite, or a suite that is gone would otherwise leave only green tests.
 */
export default class CountReporter implements Reporter {
  readonly #compared = new Set<string>();

  onTestEnd(_: TestCase, { annotations }: TestResult) {
    for (const { type, description } of annotations) {
      if (type === comparedPicture && description) {
        this.#compared.add(description);
      }
    }
  }

  onEnd({ status }: FullResult): Promise<Pick<FullResult, 'status'>> {
    const missing = uncomparedPictures(this.#compared, process.argv.slice(2));
    if (missing.length === 0) {
      return Promise.resolve({ status });
    }
    console.error(`${missing.length} pictures were not compared:\n${missing.join('\n')}`);
    return Promise.resolve({ status: 'failed' });
  }

  printsToStdio() {
    return false;
  }
}
