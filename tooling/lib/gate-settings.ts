/**
 * Settings that decide what the gates look at, and that no fixture covers: a gate that is not run, or
 * that ignores a file, reports nothing. They are listed here a second time (doc 05, section 11).
 */
import path from 'node:path';
import { agreedListProblems, settingLines } from './agreed-list.ts';
import type { liftedLimits, unmeasuredPages } from './lighthouse-exceptions.ts';

const listedIn = 'tooling/lib/gate-settings.ts';

const agreedTasks: readonly string[] = [
  'typecheck',
  'lint',
  'lint:fixtures',
  'suppressions',
  'repository',
  'depcruise',
  'depcruise:fixtures',
  'knip',
  'plain-node',
  'themes',
  'test',
  'test:tooling',
  'integration',
  'build',
  'budgets',
  'doctor',
  'test:e2e',
];

const agreedKnipSettings: readonly string[] = [
  '$schema: ./node_modules/knip/schema.json',
  'ignoreIssues.apps/web/src/astryx-themes.ts: exports, types',
  'ignoreIssues.apps/web/src/themes/gaffyard/gaffyard.js: exports',
  'workspaces...entry: tooling/*.ts',
  'workspaces...ignore: tooling/lint-fixtures/**',
  'workspaces...project: *.{ts,mjs}, tooling/**/*.{ts,mjs}, !tooling/{lint,boundary}-fixtures/**',
  'workspaces.apps/web.entry: src/themes/gaffyard/gaffyardTheme{,.doc}.{ts,mjs}, public/mockServiceWorker.js',
  'workspaces.packages/contracts.includeEntryExports: true',
  'workspaces.packages/domain.includeEntryExports: true',
  'workspaces.packages/mock-api.includeEntryExports: true',
  'workspaces.packages/ui.entry: astryx.integration.mjs, src/*.doc.mjs, templates/*.doc.mjs',
  'workspaces.packages/ui.postcss: true',
];

/** What `next.config.ts` and the app read. A build with another value is another build. */
const deploymentVariables =
  'NEXT_PUBLIC_SITE_URL, DEFAULT_TENANT, NEXT_PUBLIC_MOCK_API_HOST, VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_BRANCH_URL, VERCEL_URL';

/**
 * Without one of these, Turborepo can take an old result from its cache, although a file or a variable
 * has changed.
 */
const agreedTurboSettings: readonly string[] = [
  'globalDependencies: tsconfig.base.json, tooling/**, .node-version',
  'globalPassThroughEnv: PLAYWRIGHT_BROWSERS_PATH',
  'tasks.transit.dependsOn: ^transit',
  'tasks.typecheck.dependsOn: transit',
  `tasks.typecheck.env: ${deploymentVariables}`,
  'tasks.test.dependsOn: transit',
  'tasks.integration.dependsOn: transit',
  'tasks.build.dependsOn: transit, typecheck',
  `tasks.build.env: ${deploymentVariables}`,
  'tasks.build.outputs: .next/**, !.next/cache/**, !.next/dev/**',
  'tasks.build.inputs: $TURBO_DEFAULT$, .env*',
  'tasks.budgets.dependsOn: build',
  `tasks.budgets.env: ${deploymentVariables}`,
  'tasks.budgets.inputs: $TURBO_DEFAULT$, .env*',
  'tasks.doctor.dependsOn: build',
  'tasks.test:e2e.dependsOn: build',
  `tasks.test:e2e.env: ${deploymentVariables}`,
  'tasks.test:e2e.inputs: $TURBO_DEFAULT$, .env*',
  'tasks.pictures:update.dependsOn: build',
  `tasks.pictures:update.env: ${deploymentVariables}`,
  'tasks.lighthouse.dependsOn: build',
  `tasks.lighthouse.env: ${deploymentVariables}`,
  'tasks.lighthouse.inputs: $TURBO_DEFAULT$, .env*',
];

/** The limits of `lighthouse.ts` (DEC-56). A looser number needs a decision, as in the budgets. */
const agreedLighthouseSettings: readonly string[] = [
  'runs: 3',
  'millisecondsForPort: 30000',
  'phone.formFactor: mobile',
  'phone.screenEmulation.mobile: true',
  'phone.screenEmulation.width: 412',
  'phone.screenEmulation.height: 823',
  'phone.screenEmulation.deviceScaleFactor: 1.75',
  'phone.screenEmulation.disabled: false',
  'phone.throttlingMethod: devtools',
  'phone.throttling.requestLatencyMs: 562.5',
  'phone.throttling.downloadThroughputKbps: 1474.56',
  'phone.throttling.uploadThroughputKbps: 675',
  'phone.throttling.cpuSlowdownMultiplier: 4',
  'phone.throttling.rttMs: 150',
  'phone.throttling.throughputKbps: 1638.4',
  'limits.public.atLeast.performance: 0.9',
  'limits.public.atLeast.accessibility: 1',
  'limits.public.atLeast.best-practices: 1',
  'limits.public.atLeast.seo: 1',
  'limits.public.atMost.largest-contentful-paint: 2500',
  'limits.public.atMost.total-blocking-time: 300',
  'limits.public.atMost.cumulative-layout-shift: 0.1',
  'limits.private.atLeast.performance: 0.85',
  'limits.private.atLeast.accessibility: 1',
  'limits.private.atLeast.best-practices: 1',
  'limits.private.atMost.largest-contentful-paint: 2500',
  'limits.private.atMost.total-blocking-time: 300',
  'limits.private.atMost.cumulative-layout-shift: 0.1',
  'pages.northlight/en: public',
  'pages.sahra/en: public',
  'pages.sahra/ar: public',
  'pages.northlight/en/ops: private',
  'pages.sahra/ar/account: private',
  'pages.northlight/en/sign-in: private',
  'pages.sahra/ar/sign-in: private',
  'pages.northlight/en/admin/locations: private',
  'pages.sahra/ar/admin/locations: private',
  'pages.northlight/en/admin/locations/new: private',
];

/**
 * The exceptions of `lighthouse-exceptions.ts` (DEC-56). The owner allowed the lifted limits on
 * 2026-12-27, for these pages, these limits and this date. Another page, limit or date is a new decision
 * of the owner. The dates of the pages that are not measured were chosen by the author, owner informed.
 */
const agreedLighthouseExceptions: readonly string[] = [
  'lifted for northlight/en/admin/locations until 2027-03-31: performance, total-blocking-time',
  'lifted for sahra/ar/admin/locations until 2027-03-31: performance, total-blocking-time',
  'lifted for northlight/en/admin/locations/new until 2027-03-31: performance, total-blocking-time',
  'not measured until 2027-03-31: northlight/en/admin/locations/*',
  'not measured until 2027-03-31: northlight/en/admin/locations/*/edit',
];

/** `pnpm check` runs every task, and only through `turbo run`, where one failure fails the command. */
export function checkScriptProblems(manifest: { scripts?: { check?: string } }): string[] {
  const command = manifest.scripts?.check ?? '';
  const tasks = /^(?:[A-Z_]+=\S+ )*turbo run ([\w: -]+)$/.exec(command)?.[1];
  return tasks
    ? agreedListProblems(
        'package.json: the script "check"',
        tasks.split(' '),
        agreedTasks,
        listedIn,
      )
    : ['package.json: the script "check" must be one `turbo run` with the names of the tasks'];
}

export function knipProblems(config: unknown): string[] {
  return agreedListProblems('knip.json', settingLines(config), agreedKnipSettings, listedIn);
}

/** Settings of knip in a `package.json` count as much as those in `knip.json`. */
export function knipKeyProblems(
  manifests: readonly { readonly file: string; readonly content: object }[],
): string[] {
  return manifests
    .filter(({ content }) => 'knip' in content)
    .map(({ file }) => `${file}: the settings of knip belong in knip.json`);
}

export function turboProblems(config: unknown): string[] {
  const found = settingLines(config).filter((line) =>
    /^(?:global\w+|tasks\..+\.(?:inputs|dependsOn|env|passThroughEnv|outputs)): /.test(line),
  );
  return agreedListProblems('turbo.json', found, agreedTurboSettings, listedIn);
}

export function lighthouseProblems(config: unknown): string[] {
  const file = 'tooling/lib/lighthouse.ts';
  return agreedListProblems(file, settingLines(config), agreedLighthouseSettings, listedIn);
}

export function lighthouseExceptionProblems(
  lifted: typeof liftedLimits,
  unmeasured: typeof unmeasuredPages,
): string[] {
  const found = [
    ...lifted.flatMap(({ pages, lifts, until }) =>
      pages.map((page) => `lifted for ${page} until ${until}: ${lifts.join(', ')}`),
    ),
    ...unmeasured.map(({ page, until }) => `not measured until ${until}: ${page}`),
  ];
  const file = 'tooling/lib/lighthouse-exceptions.ts';
  return agreedListProblems(file, found, agreedLighthouseExceptions, listedIn);
}

/**
 * Text without which Lighthouse would measure something else, or nothing, or an exception from its gate
 * would not end by the clock of the computer (DEC-56), and one setting of the build that a budget may
 * not notice (DEC-45).
 */
const agreedText: Readonly<Record<string, readonly string[]>> = {
  'tooling/check-lighthouse.ts': [
    "lighthouse(url, { ...phone, port, onlyCategories, logLevel: 'error' })",
    'const { limits, pages, phone, runs } = lighthouseSettings;',
    'judge(page, results, limits[kind], exceptionFor(page, now));',
    'await checkPages(new Date());',
  ],
  'package.json': [
    '"lighthouse": "NEXT_PUBLIC_SITE_URL=http://localhost:3300 DEFAULT_TENANT=northlight turbo run lighthouse",',
  ],
  'apps/web/next.config.ts': ['turbopackChunking: { minChunkSize: 6000 },'],
  'apps/web/package.json': ['"lighthouse": "node ../../tooling/check-lighthouse.ts",'],
};

export function agreedTextProblems(read: (file: string) => string): string[] {
  return Object.entries(agreedText).flatMap(([file, texts]) => {
    const content = read(file).replace(/^\s*\/\/.*\n/gm, '');
    return texts
      .filter((text) => !content.includes(text))
      .map((text) => `${file}: expected the text \`${text.trim()}\` (${listedIn})`);
  });
}

/**
 * What the Lighthouse gate may read from its environment: whether two variables of the build are set.
 * Anything else could move its limits or its calendar from outside, and leave no trace in the code.
 */
const agreedEnvironment =
  "const missing = ['NEXT_PUBLIC_SITE_URL', 'DEFAULT_TENANT'].filter((name) => !process.env[name]);";

export function gateEnvironmentProblems(read: (file: string) => string): string[] {
  // A set takes in what is added while it is read, so this follows the imports to their end.
  const files = new Set(['tooling/check-lighthouse.ts']);
  const problems: string[] = [];
  for (const file of files) {
    const content = read(file);
    for (const [, module = ''] of content.matchAll(/'(\.[^']*\.ts)'/g)) {
      files.add(path.posix.join(path.posix.dirname(file), module));
    }
    problems.push(
      ...content
        .split('\n')
        .filter((line) => /\benv\b/.test(line) && line !== agreedEnvironment)
        .map((line) => `${file}: reads the environment in \`${line.trim()}\` (${listedIn})`),
    );
  }
  return problems;
}

/** A second configuration in a package would change the settings of its tasks. */
export function nestedTurboProblems(files: readonly string[]): string[] {
  return files
    .filter((file) => /(?:^|\/)turbo\.jsonc?$/.test(file) && file !== 'turbo.json')
    .map((file) => `${file}: the only configuration of Turborepo is turbo.json in the root`);
}
