/**
 * Runs the gate scripts themselves, each in a small repository made for the test. The modules in `lib`
 * have tests of their own; what is tested here is that a script looks at the right files and that a
 * problem ends in a failing exit code.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describeMachine } from './lib/host-speed.ts';
import { lighthouseSettings } from './lib/lighthouse.ts';
import { temporaryFolder } from './lib/temporary-folder.ts';
import { pictureFiles, picturePlatforms } from './visual/settings.ts';

const projectRoot = path.join(import.meta.dirname, '..');
let root = '';

beforeEach(() => {
  root = temporaryFolder('scripts');
  spawnSync('git', ['init', '--quiet'], { cwd: root });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function write(file: string, content: string | Buffer, mode?: number) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), content, { mode });
}

function copy(...files: string[]) {
  for (const file of files) {
    cpSync(path.join(projectRoot, file), path.join(root, file), { recursive: true });
  }
}

function run(
  script: string,
  options: {
    readonly cwd?: string;
    readonly env?: NodeJS.ProcessEnv;
    readonly args?: readonly string[];
  } = {},
) {
  const { cwd = root, env = process.env, args = [] } = options;
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [path.join(root, 'tooling', script), ...args],
    { cwd, env, encoding: 'utf8' },
  );
  return { status, output: `${stdout}${stderr}` };
}

describe('check-suppressions', () => {
  const suppression = `// biome-${'ignore'} lint/a: why\n`;
  beforeEach(() => copy('tooling/check-suppressions.ts', 'tooling/lib'));

  it('passes without suppressions', () => {
    write('packages/ui/src/Money.tsx', 'export {};\n');
    expect(run('check-suppressions.ts')).toMatchObject({ status: 0 });
  });

  it.each([
    'packages/ui/src/Money.tsx',
    'packages/domain/src/money.ts',
    'apps/web/src/app/page.tsx',
    'apps/web/src/app/globals.css',
    'apps/web/next.config.mjs',
    'tooling/boundary-fixtures/packages/domain/src/price.ts',
    'biome.json',
  ])('reads %s', (file) => {
    write(file, suppression);
    const { status, output } = run('check-suppressions.ts');
    expect(output).toContain(`${file}:1`);
    expect(status).toBe(1);
  });

  it('fails when git lists no files', () => {
    write('.gitignore', '*\n');
    expect(run('check-suppressions.ts')).toMatchObject({
      status: 1,
      output: expect.stringContaining('git lists no files'),
    });
  });
});

describe('check-repository', () => {
  beforeEach(() => {
    copy('tooling/check-repository.ts', 'tooling/lib', 'tooling/visual');
    copy('tooling/check-lighthouse.ts', '.github/workflows/ci.yml');
    copy('vitest.config.ts', 'apps/web/package.json', 'apps/web/next.config.ts');
    copy('apps/web/playwright.config.ts');
    copy('packages/ui/package.json', 'packages/ui/vitest.config.ts');
    copy('biome.json', 'knip.json', 'package.json', 'pnpm-workspace.yaml', 'turbo.json');
    copy('apps/web/src/app/globals.css');
    copy('apps/web/e2e/count-reporter.ts', 'apps/web/e2e/visual.spec.ts');
    copy('packages/ui/test/showcases.test.tsx', 'packages/ui/templates');
    for (const file of picturePlatforms.flatMap(pictureFiles)) {
      write(file, '');
    }
  });

  it('passes for the settings of the project', () => {
    write('tooling/boundary-fixtures/packages/ui/package.json', '{"dependencies":{"a":"*"}}');
    expect(run('check-repository.ts')).toMatchObject({ status: 0 });
  });

  it.each([
    ['packages/ui/biome.json', '{}'],
    ['apps/web/.biome.jsonc', '{}'],
    ['apps/web/turbo.json', '{ "extends": ["//"] }'],
    ['packages/ui/package.json', '{"dependencies":{"a":"^1.0.0"}}'],
    ['tooling/new/package.json', '{"dependencies":{"a":"^1.0.0"}}'],
    ['packages/ui/src/Money.spec.tsx', ''],
    ['packages/ui/src/money.styl', ''],
    ['apps/web/src/app/globals.css', 'a { order: 1 }'],
    ['pnpm-workspace.yaml', 'packages:\n  - apps/*\n'],
    ['biome.json', '{ "linter": { "enabled": false } }'],
    ['knip.json', '{ "ignore": ["**"] }'],
    ['package.json', '{ "scripts": { "check": "turbo run lint" } }'],
    ['packages/ui/package.json', '{ "knip": { "ignore": ["**"] } }'],
    ['turbo.json', '{ "tasks": { "//#themes": { "inputs": ["package.json"] } } }'],
    ['.github/workflows/ci.yml', 'jobs: {}'],
    ['apps/web/playwright.config.ts', 'export default {};'],
    ['apps/web/e2e/visual.spec.ts', 'const options = { maxDiffPixels: 100 };'],
    ['packages/ui/test/pictures/linux/gone-sahra-dark.png', ''],
  ])('fails for %s with %j', (file, content) => {
    write(file, content);
    const { status, output } = run('check-repository.ts');
    expect(output).toContain(`${file}: `);
    expect(status).toBe(1);
  });

  it('fails for a looser limit of Lighthouse', () => {
    const file = 'tooling/lib/lighthouse.ts';
    const text = readFileSync(path.join(root, file), 'utf8');
    const limit = "'largest-contentful-paint': 2500";
    write(file, text.replace(limit, "'largest-contentful-paint': 4000"));
    const { status, output } = run('check-repository.ts');
    expect(output).toContain(`${file}: `);
    expect(status).toBe(1);
  });

  it('fails for a later date of an exception from the Lighthouse gate', () => {
    const file = 'tooling/lib/lighthouse-exceptions.ts';
    const text = readFileSync(path.join(root, file), 'utf8');
    write(file, text.replace("until: '2027-03-31'", "until: '2027-06-30'"));
    const { status, output } = run('check-repository.ts');
    expect(output).toContain(`${file}: `);
    expect(status).toBe(1);
  });

  it('fails for a Lighthouse gate that can be told another day', () => {
    const file = 'tooling/lib/lighthouse-exceptions.ts';
    const text = readFileSync(path.join(root, file), 'utf8');
    write(file, text.replace('now.toISOString()', '(process.env.TODAY ?? now.toISOString())'));
    const { status, output } = run('check-repository.ts');
    expect(output).toContain(`${file}: reads the environment`);
    expect(status).toBe(1);
  });

  it('fails for an exception whose page is no longer in the Lighthouse gate', () => {
    const file = 'tooling/lib/lighthouse.ts';
    const text = readFileSync(path.join(root, file), 'utf8');
    write(file, text.replace("    'sahra/ar/admin/locations': 'private',\n", ''));
    const { status, output } = run('check-repository.ts');
    expect(output).toContain('sahra/ar/admin/locations: is not in the Lighthouse gate');
    expect(status).toBe(1);
  });
});

describe('check-plain-node', () => {
  beforeEach(() => {
    copy('tooling/check-plain-node.ts');
    write('package.json', '{ "type": "module" }');
    write('packages/contracts/src/money.ts', 'export type Money = number;\n');
    write('packages/domain/src/price.ts', "export { a } from './tax.ts';\n");
    write('packages/domain/src/tax.ts', 'export const a = 1;\n');
  });

  it('passes when every module loads, also one that has only types', () => {
    expect(run('check-plain-node.ts')).toMatchObject({ status: 0 });
  });

  it.each([
    ['an import without extension', "export { a } from './tax';\n"],
    ['a module that throws', "throw new Error('no window');\n"],
    ['syntax that is more than types', 'export enum A { B }\n'],
  ])('fails for %s', (_name, content) => {
    write('packages/domain/src/price.ts', content);
    const { status, output } = run('check-plain-node.ts');
    expect(output).toContain('packages/domain/src/price.ts: ');
    expect(status).toBe(1);
  });

  it('fails when a package has no modules', () => {
    rmSync(path.join(root, 'packages/contracts'), { recursive: true });
    expect(run('check-plain-node.ts')).toMatchObject({ status: 1 });
  });
});

describe('doctor-gate', () => {
  const report = JSON.stringify({
    data: { checks: [{ id: 'built-astryx-purity', status: 'pass', message: '' }] },
  });
  /** Runs the gate with a `pnpm` that prints a good report and ends with the given exit code. */
  function runWithDoctorExit(code: number) {
    write(
      'bin/pnpm',
      `#!/bin/sh\n[ "$*" = "--silent run doctor:report" ] || exit 9\necho '${report}'\nexit ${code}\n`,
      0o755,
    );
    const env = { ...process.env, PATH: `${path.join(root, 'bin')}:${process.env.PATH}` };
    return run('doctor-gate.ts', { env });
  }
  beforeEach(() => copy('tooling/doctor-gate.ts', 'tooling/lib'));

  it('fails when doctor fails, although its report is good', () => {
    write('.next/BUILD_ID', 'id');
    expect(runWithDoctorExit(0)).toMatchObject({ status: 0 });
    expect(runWithDoctorExit(3)).toMatchObject({
      status: 1,
      output: expect.stringContaining('exit code 3'),
    });
  });

  it('fails without a build', () => {
    expect(runWithDoctorExit(0)).toMatchObject({ status: 1 });
  });
});

describe('check-budgets', () => {
  const html = (id: string, lang = 'en') =>
    `<html lang="${lang}"><link rel="stylesheet" href="/_next/static/${id}.css"/><link rel="stylesheet" href="/api/theme/${id}.css"/><script src="/_next/static/${id}.js"></script>`;
  const errorShell = '<html id="__next_error__"><script src="/_next/static/a.js"></script>';
  /** Random text, because gzip makes nothing of a repeated letter. */
  const random = (bytes: number) => randomBytes(bytes).toString('base64');
  /** The URL of the font is relative to the stylesheet, as Next.js writes it. */
  const withFont = (css: string) =>
    `@font-face{font-family:F;src:url(media/a.woff2)}/*${css.replaceAll('*', '')}*/`;
  const home = '/[tenant]/[locale]';
  const notFound = `${home}/[...path]`;
  const areas = ['account', 'ops', 'admin'].map((area) => `${home}/${area}`);
  const signIn = [`${home}/sign-in`, `${home}/signed-out`];
  const features = ['', '/new', '/[locationId]', '/[locationId]/edit'].map(
    (end) => `${home}/admin/locations${end}`,
  );
  /** The build has no HTML for a page with an id. */
  const withHtml = features.filter((route) => !route.includes('[locationId]'));
  const pagesInShells = [...signIn, ...areas, ...withHtml].flatMap((route) =>
    ['en', 'ar'].map((lang) => ({ route, lang, page: route.replace(home, `/a/${lang}`) })),
  );
  /** Every route that has a budget. */
  const known = [
    home,
    notFound,
    ...signIn,
    ...areas,
    ...areas.map((area) => `${area}/[...path]`),
    ...features,
  ];
  known.push('/_not-found', '/_global-error');

  /** What the build writes about its pages, with the scripts and stylesheets that each one loads. */
  function writePages(...routes: readonly string[]) {
    const entries = routes.map((route) => [`${route}/page`, route] as const);
    const handler = ['/api/theme/[file]/route', '/api/theme/[file]'] as const;
    const manifest = JSON.stringify(Object.fromEntries([...entries, handler]));
    write('.next/server/app-paths-manifest.json', manifest);
    write('.next/app-path-routes-manifest.json', manifest);
    for (const [entry] of entries) {
      const references = {
        [entry]: {
          entryJSFiles: { layout: ['static/a.js'], page: ['static/page.js'] },
          entryCSSFiles: { layout: [{ path: 'static/a.css', inlined: false }] },
        },
      };
      write(
        `.next/server/app${entry}_client-reference-manifest.js`,
        `globalThis.__RSC_MANIFEST = ${JSON.stringify(references)};`,
      );
      write(`.next/server/app${entry}/build-manifest.json`, '{"rootMainFiles":["static/main.js"]}');
    }
  }

  beforeEach(() => {
    copy('tooling/check-budgets.ts', 'tooling/lib');
    write('.next/BUILD_ID', 'id');
    writePages(...known);
    write(
      '.next/prerender-manifest.json',
      JSON.stringify({
        routes: {
          '/a/en': { srcRoute: home },
          '/a/ar': { srcRoute: home },
          ...Object.fromEntries(
            pagesInShells.map(({ page, route }) => [page, { srcRoute: route }]),
          ),
          '/_not-found': { srcRoute: '/_not-found' },
          '/_global-error': { srcRoute: '/_global-error' },
        },
        dynamicRoutes: {
          [home]: { fallbackSourceRoute: home },
          '/a/en/[...path]': { fallbackSourceRoute: notFound },
        },
      }),
    );
    for (const file of ['a.js', 'page.js', 'main.js']) {
      write(`.next/static/${file}`, random(1000));
    }
    write('.next/static/media/a.woff2', random(1000));
    write('.next/static/a.css', withFont(random(1000)));
    write('.next/server/app/a/en.html', html('a'));
    write('.next/server/app/a/ar.html', html('a', 'ar'));
    for (const { page, lang } of pagesInShells) {
      write(`.next/server/app${page}.html`, html('a', lang));
    }
    write('.next/server/app/a/en/[...path].html', errorShell);
    write(`.next/server/app${home}.html`, '');
    write('.next/server/app/_not-found.html', '<html><script src="/_next/static/a.js"></script>');
    write('.next/server/app/_global-error.html', errorShell);
    // Stands in for `next start`, which has the stylesheets of the tenants.
    write('theme.css', `:root{--font-family-body:F,serif}/*${random(1000)}*/`);
    write('package.json', '{ "type": "module" }');
    write('node_modules/next/package.json', '{ "type": "module" }');
    write(
      'node_modules/next/dist/bin/next',
      `import { existsSync, readFileSync } from 'node:fs';
      import { createServer } from 'node:http';
      if (process.argv[2] !== 'start') process.exit(9);
      const server = createServer(({ url }, response) => {
        const found = url === '/api/theme/a.css' && existsSync('theme.css');
        response.statusCode = found ? 200 : 404;
        response.end(found ? readFileSync('theme.css') : '');
      });
      server.listen(0, '127.0.0.1', () => {
        console.log('- Local: http://127.0.0.1:' + server.address().port);
      });`,
    );
  });

  it('passes and prints the sizes', () => {
    const { status, output } = run('check-budgets.ts');
    expect(output).toMatch(/^\/a\/en: \d+ bytes js, \d+ bytes css, \d+ bytes font \(html\)$/m);
    expect(output).toMatch(/^\/\[tenant\].*\[\.\.\.path\]: \d+ bytes js, \d+ .* \(manifests\)$/m);
    expect(status).toBe(0);
  });

  it.each([
    ['a script', '.next/static/a.js', 500_000, '/a/en: '],
    ['a script that only the manifests have', '.next/static/page.js', 500_000, `${notFound}: `],
    ['a stylesheet', '.next/static/a.css', 80_000, '/a/en: '],
    ["a tenant's stylesheet", 'theme.css', 80_000, '/a/en: '],
    ['a font', '.next/static/media/a.woff2', 200_000, '/a/ar: '],
  ])('fails when %s is too large', (_name, file, bytes, page) => {
    write(file, random(bytes));
    const { status, output } = run('check-budgets.ts');
    expect(output).toMatch(/ (?:js|css|font), budget /);
    expect(output).toContain(page);
    expect(status).toBe(1);
  });

  it('fails for a page in a language without a budget', () => {
    write('.next/server/app/a/ar.html', html('a', 'fr'));
    const { status, output } = run('check-budgets.ts');
    expect(output).toContain('"fr"');
    expect(status).toBe(1);
  });

  it('fails for a static page without a budget', () => {
    writePages(...known, '/[tenant]/[locale]/static');
    write('.next/server/app/[tenant]/[locale]/static.html', html('a'));
    const { status, output } = run('check-budgets.ts');
    expect(output).toContain('/[tenant]/[locale]/static: has no budget');
    expect(status).toBe(1);
  });

  // Nothing but the list of pages mentions it: it has no HTML and is not in the prerender manifest.
  it('fails for a page rendered on request without a budget', () => {
    writePages(...known, '/[tenant]/[locale]/dynamic');
    const { status, output } = run('check-budgets.ts');
    expect(output).toContain('/[tenant]/[locale]/dynamic: has no budget');
    expect(status).toBe(1);
  });

  it.each([
    ['.next/server/app-paths-manifest.json', '[]'],
    ['.next/server/app-paths-manifest.json', '{"/a/route":"a.js"}'],
    ['.next/app-path-routes-manifest.json', '{}'],
    [`.next/server/app${notFound}/page/build-manifest.json`, '{}'],
    [`.next/server/app${notFound}/page_client-reference-manifest.js`, ''],
    [
      `.next/server/app${notFound}/page_client-reference-manifest.js`,
      'globalThis.__RSC_MANIFEST = { page: { clientModules: {} } }',
    ],
  ])('fails when %s contains %j', (file, content) => {
    write(file, content);
    const { status, output } = run('check-budgets.ts');
    expect(output).toMatch(/needs an update|has no route/);
    expect(status).toBe(1);
  });

  it.each([
    '.next/BUILD_ID',
    '.next/static/a.css',
    '.next/static/media/a.woff2',
    '.next/server/app/a/en.html',
    'theme.css',
    'node_modules/next/dist/bin/next',
  ])('fails without %s', (file) => {
    rmSync(path.join(root, file));
    expect(run('check-budgets.ts')).toMatchObject({ status: 1 });
  });
});

// Starts the Astryx CLI ten times per test.
describe('check-themes', { timeout: 60_000 }, () => {
  const app = 'apps/web';
  const brand = `${app}/src/themes/gaffyard`;
  beforeEach(() => {
    copy('tooling/check-themes.ts', 'tooling/lib', brand);
    copy(`${app}/package.json`, `${app}/tsconfig.json`, `${app}/src/astryx-themes.ts`);
    symlinkSync(path.join(projectRoot, app, 'node_modules'), path.join(root, app, 'node_modules'));
  });
  const change = (file: string, from: string, to: string) => {
    const text = readFileSync(path.join(root, file), 'utf8');
    expect(text).toContain(from);
    write(file, text.replace(from, to));
  };

  it('passes for the files of the project', () => {
    expect(run('check-themes.ts')).toMatchObject({ status: 0 });
  });

  it('fails for a changed theme source', () => {
    change(`${brand}/gaffyardTheme.ts`, '#b45309', '#b45308');
    const { status, output } = run('check-themes.ts');
    expect(output).toContain('gaffyard.css: out of date');
    expect(status).toBe(1);
  });

  it('fails for files that are edited, missing or not generated', () => {
    change(`${brand}/gaffyard.css`, '--color-accent', '--x');
    change(`${app}/src/astryx-themes.ts`, 'stone/fonts', 'x/fonts');
    rmSync(path.join(root, brand, 'gaffyard.js'));
    write(`${brand}/extra.js`, '');
    const { status, output } = run('check-themes.ts');
    expect(output).toContain('gaffyard.css: out of date');
    expect(output).toContain('astryx-themes.ts: out of date');
    expect(output).toContain('gaffyard.js: missing');
    expect(output).toContain('extra.js: not generated');
    expect(status).toBe(1);
  });
});

describe('check-lint-fixtures', () => {
  const fixture = 'tooling/lint-fixtures/packages/contracts/src/types.ts';
  beforeEach(() => {
    copy('tooling/check-lint-fixtures.ts', 'tooling/lib/temporary-folder.ts');
    copy('tooling/lint-fixtures', 'tooling/biome-plugins');
    copy('biome.json', '.gitignore');
    symlinkSync(path.join(projectRoot, 'node_modules'), path.join(root, 'node_modules'));
  });
  const readCopy = (file: string) => readFileSync(path.join(root, file), 'utf8');

  it('passes for the fixtures of the project', () => {
    expect(run('check-lint-fixtures.ts')).toMatchObject({ status: 0 });
  });

  it.each([
    ['is not rejected', 'export const fine = 1; // expect: noExplicitAny\n', 'noExplicitAny'],
    ['is rejected without a comment', 'export const wrong: any = 1;\n', 'expected nothing'],
  ])('fails when a line %s', (_name, line, message) => {
    write(fixture, `${readCopy(fixture)}${line}`);
    const { status, output } = run('check-lint-fixtures.ts');
    expect(output).toContain(message);
    expect(status).toBe(1);
  });

  it('reports an override without rules', () => {
    write('biome.json', readCopy('biome.json').replace('"overrides": [', '"overrides": [{},'));
    expect(run('check-lint-fixtures.ts')).toMatchObject({
      status: 1,
      output: expect.stringContaining('overrides[0] has no linter.rules'),
    });
  });
});

describe('download-pictures', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
  const [first = '', ...others] = pictureFiles('linux');

  /** The command `gh` for the script: it copies the folder `artifact`, links as links. */
  function download(args = ['42']) {
    write(
      'bin/gh',
      `#!${process.execPath}
require('node:fs').writeFileSync('gh-arguments', process.argv.slice(2, 5).join(' '));
require('node:fs').cpSync('artifact', process.argv.at(-1), { recursive: true, verbatimSymlinks: true });
`,
      0o755,
    );
    const PATH = `${path.join(root, 'bin')}${path.delimiter}${process.env.PATH}`;
    return run('download-pictures.ts', { env: { ...process.env, PATH }, args });
  }
  const contentOf = (file: string) => readFileSync(path.join(root, file));

  beforeEach(() => {
    copy('tooling/download-pictures.ts', 'tooling/lib', 'tooling/visual');
    for (const file of [first, ...others]) {
      write(`artifact/${file}`, png);
      write(file, 'old');
    }
  });

  it('replaces the pictures, each time it runs', () => {
    expect(download()).toMatchObject({
      status: 0,
      output: expect.stringContaining('144 pictures copied'),
    });
    expect(contentOf('gh-arguments').toString()).toBe('run download 42');
    expect(contentOf(first)).toEqual(png);
    write(first, 'old');
    expect(download()).toMatchObject({ status: 0 });
    expect(contentOf(first)).toEqual(png);
  });

  it.each([
    '.github/workflows/ci.yml',
    'packages/ui/test/setup.ts',
    'packages/ui/test/pictures/linux/other.png',
    'packages/ui/test/pictures/darwin/money-showcase-sahra-dark-800.png',
  ])('refuses %s and still copies the pictures', (file) => {
    write(`artifact/${file}`, png);
    const { status, output } = download();
    expect(output).toContain(`Refused "${file}"`);
    expect(status).toBe(1);
    expect(existsSync(path.join(root, file))).toBe(false);
    expect(contentOf(first)).toEqual(png);
  });

  it('refuses a file that is no picture, and a link', () => {
    const [second = ''] = others;
    write('secret', png);
    write(`artifact/${first}`, '<svg/>');
    rmSync(path.join(root, 'artifact', second));
    symlinkSync(path.join(root, 'secret'), path.join(root, 'artifact', second));
    const { status, output } = download();
    expect(output).toContain(`Refused "${first}"`);
    expect(output).toContain(`Refused "${second}"`);
    expect(status).toBe(1);
    expect(contentOf(first).toString()).toBe('old');
    expect(contentOf(second).toString()).toBe('old');
  });

  it('says which pictures are missing', () => {
    rmSync(path.join(root, 'artifact', first));
    expect(download()).toMatchObject({
      status: 1,
      output: expect.stringContaining(`Missing ${first}`),
    });
  });

  it.each([[[]], [['--repo=other/other']]])('takes only the number of a run: %j', (args) => {
    expect(download(args)).toMatchObject({ status: 1, output: expect.stringContaining('Usage') });
  });
});

describe('check-lighthouse', () => {
  const env = { ...process.env, NEXT_PUBLIC_SITE_URL: 'http://localhost', DEFAULT_TENANT: 'a' };
  const check = (options: NodeJS.ProcessEnv = {}) =>
    run('check-lighthouse.ts', {
      cwd: path.join(root, 'apps/web'),
      env: { ...env, TMPDIR: path.join(root, 'temporary'), ...options },
    });
  /** The gate on a computer whose clock says `now`. It is changed for the process, from outside. */
  const checkAt = (now: string) => {
    write(
      'clock.mjs',
      `const Real = Date;
globalThis.Date = class extends Real {
  constructor(...values) { super(...(values.length > 0 ? values : ['${now}'])); }
  static now() { return Real.parse('${now}'); }
};
`,
    );
    const clock = pathToFileURL(path.join(root, 'clock.mjs'));
    return check({ NODE_OPTIONS: `--import=${clock}` });
  };
  const ending = (name: string) => readFileSync(path.join(root, `${name}.txt`), 'utf8');

  // Stand-ins that note how they ended. A server that nobody stops ends by itself, so that a gate that
  // forgets it fails here instead of leaving a process behind.
  const server = `import { writeFileSync } from 'node:fs';
const end = (how) => { writeFileSync('../../server.txt', how); process.exit(); };
process.on('SIGTERM', () => end('stopped'));
setTimeout(() => end('left over'), 5000);
console.log('http://localhost:1 ');
`;
  const browser = `import { writeFileSync } from 'node:fs';
export const chromium = { launchPersistentContext: async (profile) => {
  setTimeout(() => writeFileSync(profile + '/DevToolsActivePort', '4321\\n/devtools'), 200);
  return { once: () => {}, close: async () => writeFileSync('../../browser.txt', 'closed') };
} };
`;
  // Every audit has a value of its own, so that a result shows which one it came from.
  const lighthouse = `const audits = { 'largest-contentful-paint': 0, 'total-blocking-time': 2,
  'cumulative-layout-shift': 0.03, 'mainthread-work-breakdown': 4, 'max-potential-fid': 5 };
const good = new Proxy({}, { get: () => ({ score: 1 }) });
const details = { type: 'table', items: [
  { score: 0.02, node: { type: 'node', selector: 'main > h1', boundingRect: { top: 8 } },
    subItems: { items: [{ cause: 'Web font loaded' }] } },
  { score: 0.01 },
] };
export default async (url, { port }) => ({ lhr: {
  categories: good,
  audits: { 'layout-shifts': { id: 'layout-shifts', score: 1, details }, ...Object.fromEntries(
    Object.entries({ ...audits, 'largest-contentful-paint': port - 4320 })
      .map(([id, numericValue]) => [id, { id, numericValue, score: 1 }])) },
  environment: { benchmarkIndex: 6 },
  configSettings: { throttling: { cpuSlowdownMultiplier: 7 } },
} });
`;
  const machine = describeMachine(cpus());
  const pages = Object.entries(lighthouseSettings.pages);
  /** All that is printed for the machine and the pages before the one that is named, or for all. */
  const printedBefore = (next?: string, slow: readonly string[] = [], excepted = slow) => {
    const done = pages.slice(0, next ? pages.findIndex(([page]) => page === next) : undefined);
    return [
      `host: ${machine.cpu}, ${machine.logicalProcessors} logical processors`,
      ...done.flatMap(([page, kind]) => {
        const score = slow.includes(page) ? 0.82 : 1;
        const blocking = slow.includes(page) ? 394 : 2;
        return [
          page,
          ...Object.entries(lighthouseSettings.limits[kind].atLeast).map(([name, limit]) => {
            const value = name === 'performance' ? score : 1;
            return `  ${name}: ${value}, ${value}, ${value} (limit ${limit})`;
          }),
          '  largest-contentful-paint: 1, 1, 1 (limit 2500)',
          `  total-blocking-time: ${blocking}, ${blocking}, ${blocking} (limit 300)`,
          '  cumulative-layout-shift: 0.03, 0.03, 0.03 (limit 0.1)',
          ...(excepted.includes(page)
            ? [
                '  excepted until 2027-03-31: performance is 0.82, expected at least 0.85',
                '  excepted until 2027-03-31: total-blocking-time is 394, expected at most 300',
              ]
            : []),
          '  benchmark index of the host: 6, 6, 6',
          '  processor slowdown: 7, 7, 7',
          '  main-thread work: 4, 4, 4',
          '  longest task: 5, 5, 5',
          '  weak audits: none',
          '  moved: 0.0200 main > h1 {"top":8} Web font loaded',
          '  moved: 0.0100 unknown',
          ...[1, 2, 3].map(
            (number) =>
              `lighthouse-run {"page":"${page}","run":${number},"cpu":"${machine.cpu}","logicalProcessors":${machine.logicalProcessors},"benchmarkIndex":6,"cpuSlowdown":7,"mainThreadWork":4,"longestTask":5,"performance":${score},"accessibility":1,"best-practices":1,"seo":1,"largest-contentful-paint":1,"total-blocking-time":${blocking},"cumulative-layout-shift":0.03}`,
          ),
        ];
      }),
      '',
    ].join('\n');
  };

  function installed(name: string, content: string) {
    write(`node_modules/${name}/package.json`, '{ "type": "module", "main": "index.js" }');
    write(`node_modules/${name}/index.js`, content);
  }

  beforeEach(() => {
    copy('tooling/check-lighthouse.ts', 'tooling/lib');
    write('package.json', '{ "type": "module" }');
    write('apps/web/.next/BUILD_ID', 'id');
    write('apps/web/node_modules/next/dist/bin/next', server);
    write('apps/web/node_modules/next/package.json', '{ "type": "module" }');
    mkdirSync(path.join(root, 'temporary'));
    installed('playwright', browser);
    installed('lighthouse', lighthouse);
  });

  it('passes with a port that the browser writes late, and stops what it started', () => {
    expect(check()).toEqual({
      status: 0,
      output: `${printedBefore()}Lighthouse: the medians of 3 runs are within the limits\n`,
    });
    expect([ending('server'), ending('browser')]).toEqual(['stopped', 'closed']);
  });

  it('fails when a page is over a limit', () => {
    installed(
      'lighthouse',
      lighthouse.replace("'total-blocking-time': 2", "'total-blocking-time': 301"),
    );
    const { status, output } = check();
    expect(status).toBe(1);
    expect(output).toContain('sahra/ar: total-blocking-time is 301, expected at most 300\n');
  });

  describe('with the exception for the pages of the Locations', () => {
    const slowPages = [
      'northlight/en/admin/locations',
      'sahra/ar/admin/locations',
      'northlight/en/admin/locations/new',
    ];
    /** Values as on a slow computer of CI, on the pages whose address has `part` in it. */
    const slowOn = (part: string) =>
      installed(
        'lighthouse',
        `${lighthouse.replace('export default', 'const measured =')}
const slow = new Proxy({}, { get: (_, name) => ({ score: name === 'performance' ? 0.82 : 1 }) });
export default async (url, options) => {
  const { lhr } = await measured(url, options);
  if (!url.includes('${part}')) return { lhr };
  lhr.audits['total-blocking-time'].numericValue = 394;
  return { lhr: { ...lhr, categories: slow } };
};
`,
      );
    const lastMoment = '2027-03-31T23:59:59.999Z';
    const dayAfter = '2027-04-01T00:00:00.000Z';

    it('passes, and says what is over a limit and until when', () => {
      slowOn('/admin/locations');
      expect(checkAt(lastMoment)).toEqual({
        status: 0,
        output: `${printedBefore(undefined, slowPages)}Lighthouse: the medians of 3 runs are within the limits, but for 6 with an exception (see above)\n`,
      });
    });

    it('fails after the last day, by the clock of the computer', () => {
      slowOn('/admin/locations');
      const { status, output } = checkAt(dayAfter);
      expect(status).toBe(1);
      expect(output.startsWith(printedBefore(undefined, slowPages, []))).toBe(true);
      for (const page of slowPages) {
        expect(output).toContain(
          `${page}: total-blocking-time is 394, expected at most 300 (its exception ended on 2027-03-31, DEC-56)\n`,
        );
      }
    });

    it('fails for another page with the same values', () => {
      slowOn('/ops');
      const { status, output } = checkAt(lastMoment);
      expect(status).toBe(1);
      expect(output).toContain(
        'northlight/en/ops: total-blocking-time is 394, expected at most 300\n',
      );
      expect(output).not.toContain('excepted until');
    });
  });

  it('has printed the machine and the pages before when a later page fails', () => {
    const failing = "=> { if (url.endsWith('/ops')) throw new Error('no result'); return { lhr: {";
    installed(
      'lighthouse',
      lighthouse.replace('=> ({ lhr: {', failing).replace('} });\n', '} }; };\n'),
    );
    const { status, output } = check();
    expect(status).toBe(1);
    expect(output.startsWith(printedBefore('northlight/en/ops'))).toBe(true);
    expect(output).toContain('no result');
  });

  it('waits for the port as long as the setting says', () => {
    const settings = 'tooling/lib/lighthouse.ts';
    const text = readFileSync(path.join(root, settings), 'utf8');
    // The stand-in writes the port after 200 ms.
    write(settings, text.replace('millisecondsForPort: 30_000', 'millisecondsForPort: 100'));
    expect(check()).toMatchObject({
      status: 1,
      output: expect.stringContaining('wrote no port for Lighthouse within 100 ms'),
    });
    expect([ending('server'), ending('browser')]).toEqual(['stopped', 'closed']);
  });

  it('stops the server when the browser does not start', () => {
    installed('playwright', browser.replace('setTimeout(', "throw new Error('no browser');("));
    expect(check()).toMatchObject({ status: 1, output: expect.stringContaining('no browser') });
    expect(ending('server')).toBe('stopped');
  });

  it('stops the server and the browser when Lighthouse fails', () => {
    installed('lighthouse', "export default async () => { throw new Error('no result'); };\n");
    expect(check()).toMatchObject({ status: 1, output: expect.stringContaining('no result') });
    expect([ending('server'), ending('browser')]).toEqual(['stopped', 'closed']);
  });

  it('stops the server when the browser cannot be closed', () => {
    const failing = "close: async () => { throw new Error('not closed'); }";
    installed('playwright', browser.replace(/close: .+(?= };)/, failing));
    expect(check()).toMatchObject({ status: 1, output: expect.stringContaining('not closed') });
    expect(ending('server')).toBe('stopped');
  });

  it('reports both errors when Lighthouse fails and the browser cannot be closed', () => {
    const failing = "close: async () => { throw new Error('not closed'); }";
    installed('playwright', browser.replace(/close: .+(?= };)/, failing));
    installed('lighthouse', "export default async () => { throw new Error('no result'); };\n");
    expect(check()).toMatchObject({
      status: 1,
      output: expect.stringMatching(/no result.+not closed/),
    });
    expect(ending('server')).toBe('stopped');
  });
});
