/**
 * Settings that decide what the gates look at, and that no fixture covers: a gate that is not run, or
 * that ignores a file, reports nothing. They are listed here a second time (doc 05, section 11).
 */
import { agreedListProblems } from './agreed-list.ts';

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
  return agreedListProblems('knip.json', settings(config, []), agreedKnipSettings, listedIn);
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
  const found = settings(config, []).filter((line) =>
    /^(?:global\w+|tasks\..+\.(?:inputs|dependsOn|env|passThroughEnv|outputs)): /.test(line),
  );
  return agreedListProblems('turbo.json', found, agreedTurboSettings, listedIn);
}

/** A second configuration in a package would change the settings of its tasks. */
export function nestedTurboProblems(files: readonly string[]): string[] {
  return files
    .filter((file) => /(?:^|\/)turbo\.jsonc?$/.test(file) && file !== 'turbo.json')
    .map((file) => `${file}: the only configuration of Turborepo is turbo.json in the root`);
}

/** One line for each setting, with the path to it. */
function settings(value: unknown, path: readonly string[]): string[] {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([name, child]) => settings(child, [...path, name]));
  }
  return [`${path.join('.')}: ${Array.isArray(value) ? value.join(', ') : value}`];
}
