/**
 * Settings that decide what the gates look at, and that no fixture covers: a gate that is not run, or
 * that ignores a file, reports nothing. They are listed here a second time (doc 05, section 11).
 */
import { agreedListProblems, settingLines } from './agreed-list.ts';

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
  'lighthouse',
];

const agreedKnipSettings: readonly string[] = [
  '$schema: ./node_modules/knip/schema.json',
  'ignoreIssues.apps/web/src/astryx-themes.ts: exports, types',
  'ignoreIssues.apps/web/src/themes/gaffyard/gaffyard.js: exports',
  'workspaces...entry: tooling/*.ts',
  'workspaces...ignore: tooling/lint-fixtures/**',
  'workspaces...project: *.{ts,mjs}, tooling/**/*.{ts,mjs}, !tooling/{lint,boundary}-fixtures/**',
  'workspaces.apps/web.entry: src/themes/gaffyard/gaffyardTheme{,.doc}.{ts,mjs}',
  'workspaces.packages/contracts.includeEntryExports: true',
  'workspaces.packages/domain.includeEntryExports: true',
  'workspaces.packages/mock-api.includeEntryExports: true',
  'workspaces.packages/ui.entry: astryx.integration.mjs, src/*.doc.mjs, templates/*.doc.mjs',
  'workspaces.packages/ui.postcss: true',
];

/** What `next.config.ts` and the app read. A build with another value is another build. */
const deploymentVariables =
  'NEXT_PUBLIC_SITE_URL, DEFAULT_TENANT, VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_BRANCH_URL, VERCEL_URL';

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
  'throttling: devtools',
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
  'limits.publicInArabic.atLeast.performance: 0.8',
  'limits.publicInArabic.atLeast.accessibility: 1',
  'limits.publicInArabic.atLeast.best-practices: 1',
  'limits.publicInArabic.atLeast.seo: 1',
  'limits.publicInArabic.atMost.largest-contentful-paint: 2500',
  'limits.publicInArabic.atMost.total-blocking-time: 500',
  'limits.publicInArabic.atMost.cumulative-layout-shift: 0.1',
  'limits.publicInOtherMode.atLeast.performance: 0.6',
  'limits.publicInOtherMode.atLeast.accessibility: 1',
  'limits.publicInOtherMode.atLeast.best-practices: 1',
  'limits.publicInOtherMode.atLeast.seo: 1',
  'limits.publicInOtherMode.atMost.largest-contentful-paint: 8000',
  'limits.publicInOtherMode.atMost.total-blocking-time: 500',
  'limits.publicInOtherMode.atMost.cumulative-layout-shift: 0.1',
  'limits.privateInOtherMode.atLeast.performance: 0.6',
  'limits.privateInOtherMode.atLeast.accessibility: 1',
  'limits.privateInOtherMode.atLeast.best-practices: 1',
  'limits.privateInOtherMode.atMost.largest-contentful-paint: 8000',
  'limits.privateInOtherMode.atMost.total-blocking-time: 500',
  'limits.privateInOtherMode.atMost.cumulative-layout-shift: 0.1',
  'pages.northlight/en: public',
  'pages.sahra/en: publicInOtherMode',
  'pages.sahra/ar: publicInArabic',
  'pages.northlight/en/ops: private',
  'pages.sahra/ar/account: privateInOtherMode',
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

/** A second configuration in a package would change the settings of its tasks. */
export function nestedTurboProblems(files: readonly string[]): string[] {
  return files
    .filter((file) => /(?:^|\/)turbo\.jsonc?$/.test(file) && file !== 'turbo.json')
    .map((file) => `${file}: the only configuration of Turborepo is turbo.json in the root`);
}
