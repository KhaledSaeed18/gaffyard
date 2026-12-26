/**
 * Lighthouse on the production build (rule P1, DEC-56). Runs in the app folder after `next build`, with
 * the Chromium that Playwright has installed. What it measures and the limits are in
 * `lib/lighthouse.ts`.
 */
import { existsSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';
import { describeMachine, type HostSpeed, hostSpeedSummary, runLines } from './lib/host-speed.ts';
import {
  type Category,
  judge,
  lighthouseSettings,
  type Metric,
  type Run,
  typicalRun,
} from './lib/lighthouse.ts';
import { startBrowser } from './lib/lighthouse-browser.ts';
import { startProductionServer } from './lib/production-server.ts';
import { report } from './lib/repository-files.ts';

const { limits, pages, phone, runs } = lighthouseSettings;
const onlyCategories: Category[] = ['performance', 'accessibility', 'best-practices', 'seo'];
const metrics: readonly Metric[] = [
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
];

interface Measured {
  readonly run: Run;
  readonly speed: HostSpeed;
  readonly weak: string[];
}

async function measure(url: string, port: number): Promise<Measured> {
  const result = await lighthouse(url, { ...phone, port, onlyCategories, logLevel: 'error' });
  const lhr = result?.lhr;
  if (!lhr || lhr.runtimeError) {
    throw new Error(`${url}: ${lhr?.runtimeError?.message ?? 'Lighthouse gave no result'}`);
  }
  return {
    run: Object.fromEntries([
      ...onlyCategories.map((name) => [name, lhr.categories[name]?.score ?? null]),
      ...metrics.map((name) => [name, lhr.audits[name]?.numericValue ?? null]),
    ]),
    speed: {
      benchmarkIndex: lhr.environment.benchmarkIndex,
      cpuSlowdown: lhr.configSettings.throttling.cpuSlowdownMultiplier ?? null,
      mainThreadWork: lhr.audits['mainthread-work-breakdown']?.numericValue ?? null,
      longestTask: lhr.audits['max-potential-fid']?.numericValue ?? null,
    },
    weak: Object.values(lhr.audits)
      .filter(({ score }) => score !== null && score < 0.9)
      .map(({ id, displayValue }) => (displayValue ? `${id} (${displayValue})` : id)),
  };
}

async function checkPages(): Promise<{ problems: string[]; log: string[] }> {
  const problems: string[] = [];
  const machine = describeMachine(cpus());
  const log: string[] = [`host: ${machine.cpu}, ${machine.cores} cores`];
  const server = await startProductionServer('localhost');
  let browser: Awaited<ReturnType<typeof startBrowser>> | undefined;
  try {
    browser = await startBrowser((profile) =>
      chromium.launchPersistentContext(profile, { args: ['--remote-debugging-port=0'] }),
    );
    for (const [page, kind] of Object.entries(pages)) {
      const [tenant, ...segments] = page.split('/');
      const url = new URL(segments.join('/'), server.origin);
      url.hostname = `${tenant}.localhost`;
      const measured = [];
      while (measured.length < runs) {
        measured.push(await measure(url.href, browser.port));
      }
      const results = measured.map(({ run }) => run);
      const judged = judge(page, results, limits[kind]);
      const weak = measured[typicalRun(results)]?.weak.join(', ') || 'none';
      problems.push(...judged.problems);
      log.push(judged.summary, hostSpeedSummary(measured.map(({ speed }) => speed)));
      log.push(`  weak audits: ${weak}`, ...runLines(page, machine, measured));
    }
  } finally {
    // Whatever failed, also the start of the browser. A server that is left over keeps the output open,
    // and the job in CI would wait for it. It goes first, because closing the browser can fail.
    server.stop();
    await browser?.stop();
  }
  return { problems, log };
}

/** Without them `next start` ends at once, long before anything could say why. */
const missing = ['NEXT_PUBLIC_SITE_URL', 'DEFAULT_TENANT'].filter((name) => !process.env[name]);

if (missing.length > 0) {
  report([`${missing.join(' and ')} must be set: run \`pnpm lighthouse\` in the root folder`], '');
} else if (existsSync(path.join('.next', 'BUILD_ID'))) {
  const { problems, log } = await checkPages();
  // Also when it fails: the numbers of every run show whether one of them was an accident.
  console.log(log.join('\n'));
  report(problems, `Lighthouse: the medians of ${runs} runs are within the limits`);
} else {
  report(['There is no production build in .next: run `pnpm build` first'], '');
}
