/**
 * Lighthouse on the production build (rule P1, DEC-56). Runs in the app folder after `next build`, with
 * the Chromium that Playwright has installed. What it measures and the limits are in
 * `lib/lighthouse.ts`.
 */
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';
import {
  type Category,
  judge,
  lighthouseSettings,
  type Metric,
  type Run,
} from './lib/lighthouse.ts';
import { startProductionServer } from './lib/production-server.ts';
import { report } from './lib/repository-files.ts';

const { limits, pages, runs, throttling } = lighthouseSettings;
const categories: readonly Category[] = ['performance', 'accessibility', 'best-practices', 'seo'];
const metrics: readonly Metric[] = [
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
];

/** Lighthouse talks to the browser over a port, which has to be known before the browser starts. */
async function freePort(): Promise<number> {
  const server = createServer();
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  server.on('error', reject).listen(0, '127.0.0.1', resolve);
  await promise;
  const address = server.address();
  await new Promise((closed) => server.close(closed));
  if (typeof address !== 'object' || address === null) {
    throw new Error('The system gave no free port');
  }
  return address.port;
}

async function measure(url: string, port: number): Promise<{ run: Run; weak: string[] }> {
  const result = await lighthouse(url, {
    port,
    logLevel: 'error',
    output: 'json',
    onlyCategories: [...categories],
    // The phone and the slow network are the defaults of Lighthouse.
    throttlingMethod: throttling,
  });
  const lhr = result?.lhr;
  if (!lhr || lhr.runtimeError) {
    throw new Error(`${url}: ${lhr?.runtimeError?.message ?? 'Lighthouse gave no result'}`);
  }
  return {
    run: Object.fromEntries([
      ...categories.map((name) => [name, lhr.categories[name]?.score ?? null]),
      ...metrics.map((name) => [name, lhr.audits[name]?.numericValue ?? null]),
    ]),
    weak: Object.values(lhr.audits)
      .filter(({ score }) => score !== null && score < 0.9)
      .map(({ id, displayValue }) => (displayValue ? `${id} (${displayValue})` : id)),
  };
}

async function checkPages(): Promise<{ problems: string[]; log: string[] }> {
  const problems: string[] = [];
  const log: string[] = [];
  const server = await startProductionServer('localhost');
  const port = await freePort();
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
  try {
    for (const [page, kind] of Object.entries(pages)) {
      const [tenant, ...segments] = page.split('/');
      const url = new URL(segments.join('/'), server.origin);
      url.hostname = `${tenant}.localhost`;
      const measured = [];
      while (measured.length < runs) {
        measured.push(await measure(url.href, port));
      }
      const judged = judge(
        page,
        measured.map(({ run }) => run),
        limits[kind],
      );
      problems.push(...judged.problems);
      log.push(judged.summary, `  weak audits: ${measured[0]?.weak.join(', ') || 'none'}`);
    }
  } finally {
    await browser.close();
    server.stop();
  }
  return { problems, log };
}

if (existsSync(path.join('.next', 'BUILD_ID'))) {
  const { problems, log } = await checkPages();
  // Also when it fails: the numbers of every run show whether one of them was an accident.
  console.log(log.join('\n'));
  report(problems, `Lighthouse: the medians of ${runs} runs are within the limits`);
} else {
  report(['There is no production build in .next: run `pnpm build` first'], '');
}
