/**
 * Proves that the rules in `.dependency-cruiser.mjs` still work: runs them on
 * `tooling/boundary-fixtures`, which has the folder layout of the repository, and compares the result
 * with the first line of each file.
 *
 *   // expect: rule-a, rule-b    imports of this file break these rules, and no others
 *
 * A file without the comment must pass, so that a rule that forbids too much is found as well.
 */
import { spawnSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const fixtures = path.join(root, 'tooling/boundary-fixtures');
const configFile = path.join(root, '.dependency-cruiser.mjs');

interface CruiseResult {
  readonly summary: {
    readonly violations: readonly {
      readonly from: string;
      readonly rule: { readonly name: string; readonly severity: string };
    }[];
  };
}

function brokenRules(): Map<string, Set<string>> {
  const { stdout, stderr } = spawnSync(
    path.join(root, 'node_modules/.bin/depcruise'),
    ['--config', configFile, '--output-type', 'json', 'apps', 'packages'],
    { cwd: fixtures, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (!stdout.startsWith('{')) {
    throw new Error(`dependency-cruiser gave no JSON report:\n${stdout}${stderr}`);
  }
  const result: CruiseResult = JSON.parse(stdout);
  const broken = new Map<string, Set<string>>();
  for (const { from, rule } of result.summary.violations) {
    if (rule.severity === 'error') {
      broken.set(from, (broken.get(from) ?? new Set()).add(rule.name));
    }
  }
  return broken;
}

const list = (rules: Iterable<string>) => [...rules].toSorted().join(', ') || 'nothing';

const broken = brokenRules();
const files = globSync('{apps,packages}/**/*.ts', { cwd: fixtures });
const problems = files.flatMap((file) => {
  const [firstLine = ''] = readFileSync(path.join(fixtures, file), 'utf8').split('\n');
  const expected = list(/^\/\/ expect: (.+)$/.exec(firstLine)?.[1]?.split(', ') ?? []);
  const reported = list(broken.get(file) ?? []);
  return expected === reported ? [] : [`${file}: expected ${expected}, got ${reported}`];
});

const config: { readonly default: { readonly forbidden: readonly { readonly name: string }[] } } =
  await import(configFile);
const names = config.default.forbidden.map(({ name }) => name);
const seen = new Set([...broken.values()].flatMap((rules) => [...rules]));
for (const name of names.filter((rule) => !seen.has(rule))) {
  problems.push(`The rule ${name} has no fixture that it rejects`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`${broken.size} of ${files.length} files rejected, covering ${names.length} rules`);
}
