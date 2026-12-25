/**
 * Rule A4: `packages/contracts` and `packages/domain` run unchanged on a server. Imports every module
 * of both with Node.js alone, which strips types but needs explicit `.ts` extensions in relative
 * imports. A bundler or Vitest would hide a missing one.
 */
import { globSync } from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const modules = globSync('packages/{contracts,domain}/src/**/*.ts', { cwd: root }).filter(
  (file) => !file.endsWith('.test.ts'),
);

const problems: string[] = [];
for (const file of modules) {
  try {
    const loaded: object = await import(path.join(root, file));
    if (Object.keys(loaded).length === 0) {
      problems.push(`${file}: has no exports`);
    }
  } catch (error) {
    problems.push(`${file}: ${error}`);
  }
}
for (const name of ['contracts', 'domain']) {
  if (!modules.some((file) => file.startsWith(path.join('packages', name)))) {
    problems.push(`packages/${name}: no modules found`);
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`${modules.length} modules run in plain Node.js`);
}
