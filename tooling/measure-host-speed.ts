/**
 * SCRATCH BRANCH ONLY, never merged: collects data on how the speed of the host changes what Lighthouse
 * measures. Judges nothing. Writes one JSON object per line to the file in MEASUREMENT_FILE.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus, tmpdir } from 'node:os';
import path from 'node:path';
import lighthouse from 'lighthouse';
import { pageFunctions } from 'lighthouse/core/lib/page-functions.js';
import { type BrowserContext, chromium } from 'playwright';
import { describeMachine } from './lib/host-speed.ts';
import { lighthouseSettings } from './lib/lighthouse.ts';
import { startProductionServer } from './lib/production-server.ts';

const { pages, phone } = lighthouseSettings;
const file = process.env['MEASUREMENT_FILE'] ?? 'measurement.jsonl';
const setup = JSON.parse(process.env['MEASUREMENT'] ?? '{}') as {
  plan: (number | string)[];
  synthetic: Record<string, number[]>;
  pages?: string[];
  reference?: number;
  workloadReference?: number;
};
const write = (kind: string, value: object) => {
  const line = JSON.stringify({ kind, at: Date.now(), ...value });
  appendFileSync(file, `${line}\n`);
  console.log(line);
};

/**
 * One unit of work, the same in every call but for the names: new code that has to be compiled, objects
 * and strings, elements with styles, and their layout. As in a page that starts, little of it is hot.
 */
function unit(salt: number): number {
  const parts: string[] = [];
  for (let i = 0; i < 10; i++) {
    parts.push(
      `function f${salt}_${i}(a,b){const o={id:a,name:'n'+a,list:[a,b,a+b],s:{x:a%7,y:b%5}};` +
        `let t=0;for(const k of Object.keys(o)){t+=k.length}for(let j=0;j<6;j++){o.list.push(j*a);t+=o.list[j]|0}` +
        `if(t%3===${i % 3}){o.name=o.name+String(t)}else{o.s={...o.s,z:t}}` +
        `const m=new Map(o.list.map((v,q)=>[q,{v,w:v+${salt}}]));m.forEach((v)=>{t+=v.w%11});` +
        `return {t,o,text:JSON.stringify(o)}}`,
    );
  }
  parts.push(`const all=[];for(let r=0;r<2;r++){`);
  for (let i = 0; i < 10; i++) {
    parts.push(`all.push(f${salt}_${i}(${i}+r,${salt % 97}));`);
  }
  parts.push('}return all;');
  const results = new Function(parts.join('\n'))() as { t: number; text: string }[];
  const host = document.createElement('section');
  host.className = `host h${salt % 5}`;
  for (const [index, { t, text }] of results.slice(0, 10).entries()) {
    const row = document.createElement('div');
    row.className = `row r${index % 4}`;
    const label = document.createElement('span');
    label.textContent = text.slice(0, 40);
    const value = document.createElement('b');
    value.textContent = String(t);
    row.append(label, value);
    host.append(row);
  }
  document.body.append(host);
  const height = host.offsetHeight;
  return results.length + height;
}

const style = `body{font:16px/1.4 sans-serif;margin:16px}.host{display:grid;grid-template-columns:1fr 1fr;gap:4px;height:120px;overflow:hidden}
.row{display:flex;justify-content:space-between;padding:4px;border:1px solid #ccc}.r1{background:#eee}.r2 b{color:#333}.h2 .row span{font-weight:700}`;

/** A static page that does `units[i]` units of work in task number i, after its first paint. */
const syntheticPage = (units: readonly number[]) => `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Fixed work</title>
<meta name="description" content="A page with a fixed amount of work"><style>${style}</style></head>
<body><h1>Fixed work</h1><p>This page does the same work on every host.</p><script>
const unit=${unit.toString()};
const tasks=${JSON.stringify(units)};let salt=1;
const next=()=>{const n=tasks.shift();if(n===undefined)return;for(let i=0;i<n;i++)unit(salt++);setTimeout(next,100)};
requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(next,300)));
</script></body></html>`;

async function startSynthetic() {
  const server = createServer((request, response) => {
    const units = setup.synthetic[(request.url ?? '').slice(1)];
    response.writeHead(units ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
    response.end(units ? syntheticPage(units) : '');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return { origin: `http://127.0.0.1:${port}`, stop: () => server.close() };
}

async function startBrowser() {
  const profile = mkdtempSync(path.join(tmpdir(), 'lighthouse-'));
  const context = await chromium.launchPersistentContext(profile, {
    args: ['--remote-debugging-port=0'],
  });
  // The browser writes the file some time after it has started.
  const portFile = path.join(profile, 'DevToolsActivePort');
  let waited = 0;
  while (!(existsSync(portFile) && readFileSync(portFile, 'utf8').includes('\n'))) {
    if (waited > 30_000) throw new Error('The browser wrote no port');
    await new Promise((resolve) => setTimeout(resolve, 50));
    waited += 50;
  }
  const [port] = readFileSync(portFile, 'utf8').split('\n');
  return {
    context,
    port: Number(port),
    waited,
    stop: async () => {
      await context.close();
      rmSync(profile, { recursive: true, force: true });
    },
  };
}

/** Lighthouse's benchmark as Lighthouse runs it: on an empty page that is not slowed down. */
async function benchmark(context: BrowserContext): Promise<number> {
  const page = await context.newPage();
  try {
    return await page.evaluate(pageFunctions.computeBenchmarkIndex);
  } finally {
    await page.close();
  }
}

/** The time that a fixed number of units takes, not slowed down, in a new page each time. */
async function workload(context: BrowserContext): Promise<number> {
  const page = await context.newPage();
  try {
    await page.setContent(`<style>${style}</style><h1>Fixed work</h1>`);
    return await page.evaluate(`(()=>{const unit=${unit.toString()};
      const start=performance.now();for(let i=1;i<=400;i++)unit(i);return performance.now()-start})()`);
  } finally {
    await page.close();
  }
}

type Audits = Record<string, { numericValue?: number; details?: unknown } | undefined>;

async function measure(url: string, port: number, rate: number) {
  const result = await lighthouse(url, {
    ...phone,
    throttling: { ...phone.throttling, cpuSlowdownMultiplier: rate },
    port,
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    logLevel: 'error',
  });
  const lhr = result?.lhr;
  if (!lhr || lhr.runtimeError) {
    return { error: lhr?.runtimeError?.message ?? 'no result' };
  }
  const audits = lhr.audits as Audits;
  const number = (name: string) => audits[name]?.numericValue ?? null;
  const long = audits['long-tasks']?.details as
    | { debugData?: { tasks: { startTime: number; duration: number }[] } }
    | undefined;
  return {
    benchmarkIndex: lhr.environment.benchmarkIndex,
    slowdown: lhr.configSettings.throttling.cpuSlowdownMultiplier,
    performance: lhr.categories['performance']?.score ?? null,
    tbt: number('total-blocking-time'),
    lcp: number('largest-contentful-paint'),
    fcp: number('first-contentful-paint'),
    tti: number('interactive'),
    si: number('speed-index'),
    cls: number('cumulative-layout-shift'),
    mainThreadWork: number('mainthread-work-breakdown'),
    longestTask: number('max-potential-fid'),
    longTasks: long?.debugData?.tasks.map(({ startTime, duration }) => [startTime, duration]),
  };
}

write('host', {
  ...describeMachine(cpus()),
  lscpu: execFileSync('lscpu', { encoding: 'utf8' }),
  setup,
});
const server = await startProductionServer('localhost');
const synthetic = await startSynthetic();
// A server that is left over keeps the output open, and the job would not end.
const browser = await startBrowser().catch((error: unknown) => {
  server.stop();
  throw error;
});
try {
  write('browser', { version: browser.context.browser()?.version(), waited: browser.waited });
  const targets = [
    ...Object.keys(setup.synthetic).map((name) => ({
      page: `synthetic/${name}`,
      url: `${synthetic.origin}/${name}`,
    })),
    ...(setup.pages ?? Object.keys(pages)).map((page) => {
      const [tenant, ...segments] = page.split('/');
      const url = new URL(segments.join('/'), server.origin);
      url.hostname = `${tenant}.localhost`;
      return { page, url: url.href };
    }),
  ];
  for (const { page, url } of targets) {
    const indexes: number[] = [];
    const workloads: number[] = [];
    for (let i = 0; i < 5; i++) {
      indexes.push(await benchmark(browser.context));
      workloads.push(await workload(browser.context));
    }
    write('samples', { page, indexes, workloads });
    // The proposed design, applied: the highest of the five samples before the page. And the same with
    // the fixed work: the shortest of the five times. In turns with the fixed rates, so that a host that
    // becomes slower in between does not harm one of them only.
    const byIndex = (4 * Math.max(...indexes)) / (setup.reference ?? Number.NaN);
    const byWorkload = (4 * (setup.workloadReference ?? Number.NaN)) / Math.min(...workloads);
    const plan = setup.plan.map((step) => {
      if (step === 'index') return { mode: 'index', rate: byIndex };
      if (step === 'workload') return { mode: 'workload', rate: byWorkload };
      return { mode: 'fixed', rate: Number(step) };
    });
    for (const [order, { mode, rate }] of plan.entries()) {
      const started = Date.now();
      const found = await measure(url, browser.port, rate);
      write('run', { page, order, mode, rate, took: Date.now() - started, ...found });
    }
  }
} finally {
  await browser.stop();
  synthetic.stop();
  server.stop();
}
