import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.join(import.meta.dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

/**
 * `apps/web/package.json` says that only its CSS has side effects, so the bundler drops the import of any
 * other module of the app that nothing is taken from, without a word (DEC-45). `import '@/env.server'`
 * would check nothing. A package, such as `server-only` or `@gaffyard/contracts`, speaks for itself.
 */
const bareImport = /^\s*import\s*(['"])((?:\.{1,2}|@)\/[^'"]*)\1/gm;

const lostImports = (source: string) =>
  [...source.matchAll(bareImport)]
    .map(([, , specifier = '']) => specifier)
    .filter((specifier) => !specifier.endsWith('.css'));

describe('imports for a side effect', () => {
  const files = globSync('apps/web/src/**/*.{ts,tsx}', { cwd: root });

  it('are recognised', () => {
    const source = [
      "import '@/env.server';",
      'import "./setup"',
      "import '../../globals.css';",
      "import 'server-only';",
      "import { a } from './a';",
    ].join('\n');
    expect(lostImports(source)).toEqual(['@/env.server', './setup']);
    expect(files).toContain('apps/web/src/env.server.ts');
  });

  it('are of a stylesheet or of a package', () => {
    const lost = files.flatMap((file) => lostImports(read(file)).map((name) => `${file}: ${name}`));
    expect(lost).toEqual([]);
  });

  it('are kept for the packages that set Zod up', () => {
    // Modules of these import `zod-setup.ts` and take nothing from it.
    for (const name of ['contracts', 'mock-api']) {
      expect(JSON.parse(read(`packages/${name}/package.json`)), name).not.toHaveProperty(
        'sideEffects',
      );
    }
  });
});
