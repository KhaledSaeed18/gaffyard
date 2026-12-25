/**
 * Runs the gate scripts themselves, each in a small repository made for the test. The modules in `lib`
 * have tests of their own; what is tested here is that a script looks at the right files and that a
 * problem ends in a failing exit code.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const projectRoot = path.join(import.meta.dirname, '..');
let root = '';

beforeEach(() => {
  // The real path, because macOS has its temporary folder behind a link.
  root = realpathSync(mkdtempSync(path.join(tmpdir(), 'gaffyard-scripts-')));
  spawnSync('git', ['init', '--quiet'], { cwd: root });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function write(file: string, content: string, mode?: number) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), content, { mode });
}

function copy(...files: string[]) {
  for (const file of files) {
    cpSync(path.join(projectRoot, file), path.join(root, file), { recursive: true });
  }
}

function run(script: string, { cwd = root, env = process.env } = {}) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [path.join(root, 'tooling', script)],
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
    copy('tooling/check-repository.ts', 'tooling/lib');
    copy('biome.json', 'package.json', 'pnpm-workspace.yaml', 'apps/web/src/app/globals.css');
  });

  it('passes for the settings of the project', () => {
    write('tooling/boundary-fixtures/packages/ui/package.json', '{"dependencies":{"a":"*"}}');
    expect(run('check-repository.ts')).toMatchObject({ status: 0 });
  });

  it.each([
    ['packages/ui/biome.json', '{}'],
    ['apps/web/.biome.jsonc', '{}'],
    ['packages/ui/package.json', '{"dependencies":{"a":"^1.0.0"}}'],
    ['tooling/new/package.json', '{"dependencies":{"a":"^1.0.0"}}'],
    ['packages/ui/src/Money.spec.tsx', ''],
    ['packages/ui/src/money.styl', ''],
    ['apps/web/src/app/globals.css', 'a { order: 1 }'],
    ['pnpm-workspace.yaml', 'packages:\n  - apps/*\n'],
    ['biome.json', '{ "linter": { "enabled": false } }'],
  ])('fails for %s with %j', (file, content) => {
    write(file, content);
    const { status, output } = run('check-repository.ts');
    expect(output).toContain(`${file}: `);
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
  const html = (id: string) =>
    `<html lang="en"><link rel="stylesheet" href="/_next/static/${id}.css"/><link rel="stylesheet" href="/api/theme/${id}.css"/><script src="/_next/static/${id}.js"></script>`;
  const errorShell = '<html id="__next_error__"><script src="/_next/static/a.js"></script>';
  /** Random text, because gzip makes nothing of a repeated letter. */
  const random = (bytes: number) => randomBytes(bytes).toString('base64');
  beforeEach(() => {
    copy('tooling/check-budgets.ts', 'tooling/lib');
    write('.next/BUILD_ID', 'id');
    write(
      '.next/prerender-manifest.json',
      JSON.stringify({
        routes: {
          '/a/en': { srcRoute: '/[tenant]/[locale]' },
          '/_not-found': { srcRoute: '/_not-found' },
          '/_global-error': { srcRoute: '/_global-error' },
          '/api/theme/a.css': { srcRoute: '/api/theme/[file]' },
        },
        dynamicRoutes: {
          '/[tenant]/[locale]': { fallbackSourceRoute: '/[tenant]/[locale]' },
          '/a/en/[...path]': { fallbackSourceRoute: '/[tenant]/[locale]/[...path]' },
        },
      }),
    );
    write('.next/static/a.js', random(1000));
    write('.next/static/a.css', random(1000));
    write('.next/server/app/api/theme/a.css.body', random(1000));
    write('.next/server/app/a/en.html', html('a'));
    write('.next/server/app/a/en/[...path].html', errorShell);
    write('.next/server/app/[tenant]/[locale].html', '');
    write('.next/server/app/_not-found.html', '<html><script src="/_next/static/a.js"></script>');
    write('.next/server/app/_global-error.html', errorShell);
  });

  it('passes and prints the sizes', () => {
    expect(run('check-budgets.ts')).toMatchObject({
      status: 0,
      output: expect.stringMatching(/^\/a\/en: \d+ bytes js, \d+ bytes css$/m),
    });
  });

  it.each([
    ['a script', '.next/static/a.js', 300_000, 'js, budget'],
    ['a stylesheet', '.next/static/a.css', 80_000, 'css, budget'],
    ["a tenant's stylesheet", '.next/server/app/api/theme/a.css.body', 80_000, 'css, budget'],
  ])('fails when %s is too large', (_name, file, bytes, message) => {
    write(file, random(bytes));
    const { status, output } = run('check-budgets.ts');
    expect(output).toContain(message);
    expect(status).toBe(1);
  });

  it.each(['.next/BUILD_ID', '.next/static/a.css', '.next/server/app/a/en.html'])(
    'fails without %s',
    (file) => {
      rmSync(path.join(root, file));
      expect(run('check-budgets.ts')).toMatchObject({ status: 1 });
    },
  );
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
    copy('tooling/check-lint-fixtures.ts', 'tooling/lint-fixtures', 'tooling/biome-plugins');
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
