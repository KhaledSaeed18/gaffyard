import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import postcssConfig from '../../apps/web/postcss.config.mjs';

// The glob library of the StyleX plugin itself, called as the plugin calls it: one pattern at a time.
const requireFromApp = createRequire(
  path.join(import.meta.dirname, '../../apps/web/postcss.config.mjs'),
);
const requireFromPlugin = createRequire(requireFromApp.resolve('@stylexjs/postcss-plugin'));
const {
  globSync,
}: { globSync: (pattern: string, options: { cwd: string; ignore: string[] }) => string[] } =
  requireFromPlugin('fast-glob');

it('collects the CSS of the app and of packages/ui, without their tests', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'gaffyard-app-css-'));
  try {
    const sources = ['apps/web/src/app/page.tsx', 'packages/ui/src/Money.tsx'];
    const tests = [
      'apps/web/src/app/page.test.tsx',
      'packages/ui/src/Money.test.tsx',
      'packages/ui/src/table/cells.test.ts',
    ];
    for (const file of [...sources, ...tests]) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), '');
    }
    const cwd = path.join(root, 'apps/web');
    const { include, exclude } = postcssConfig.plugins['@stylexjs/postcss-plugin'];
    const collected = include.flatMap((pattern) => globSync(pattern, { cwd, ignore: exclude }));
    expect(collected.map((file) => path.relative(root, path.join(cwd, file))).toSorted()).toEqual(
      sources,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
