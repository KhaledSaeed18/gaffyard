/**
 * Proves that the lint rules of the project still work: lints `tooling/lint-fixtures` with the real
 * `biome.json` and compares the result, line by line, with the comments in the fixtures. A rule that
 * stops reporting after a Biome upgrade fails here instead of going quiet.
 *
 *   // expect: rule-a, rule-b    these rules, and no others, report this line
 *   // expect-next: rule-a       the same for the next line
 *
 * The fixtures sit at the paths the rules apply to, so `includes` and `overrides` are tested too.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const fixtures = path.join(root, 'tooling/lint-fixtures');

interface Diagnostic {
  readonly severity: string;
  readonly category: string;
  readonly message: string;
  readonly location: { readonly path: string; readonly start?: { readonly line: number } };
}

/** The name used in fixtures: `[name]` in a plugin's message, or the last part of the category. */
function ruleOf({ category, message }: Diagnostic): string {
  return /^\[([\w-]+)\]/.exec(message)?.[1] ?? category.split('/').at(-1) ?? category;
}

function lintFixtures(): Diagnostic[] {
  // Linted in a folder of their own, because the project's biome.json excludes them.
  const workspace = mkdtempSync(path.join(tmpdir(), 'gaffyard-lint-fixtures-'));
  try {
    cpSync(fixtures, workspace, { recursive: true });
    for (const file of ['biome.json', '.gitignore', 'tooling/biome-plugins']) {
      cpSync(path.join(root, file), path.join(workspace, file), { recursive: true });
    }
    const { stdout, stderr } = spawnSync(
      path.join(root, 'node_modules/.bin/biome'),
      ['lint', '--reporter=json', '--max-diagnostics=none', '.'],
      { cwd: workspace, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    if (!stdout.startsWith('{')) {
      throw new Error(`Biome gave no JSON report:\n${stdout}${stderr}`);
    }
    return JSON.parse(stdout).diagnostics;
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

function expectedRules(): Map<string, string[]> {
  const expected = new Map<string, string[]>();
  for (const file of globSync('**/*.*', { cwd: fixtures })) {
    const lines = readFileSync(path.join(fixtures, file), 'utf8').split('\n');
    for (const [index, line] of lines.entries()) {
      const [, next, rules] = /\bexpect(-next)?: ([\w-]+(?:, [\w-]+)*)/.exec(line) ?? [];
      if (rules) {
        expected.set(`${file}:${index + (next ? 2 : 1)}`, rules.split(', ').toSorted());
      }
    }
  }
  return expected;
}

interface RestrictionRule {
  readonly options?: {
    readonly paths?: Record<string, string>;
    readonly deniedGlobals?: Record<string, string>;
    readonly elements?: Record<string, string>;
  };
}

interface BiomeConfig {
  readonly plugins: readonly (string | { readonly path: string })[];
  readonly linter: { readonly rules: Record<string, Record<string, RestrictionRule>> };
  readonly overrides: readonly { readonly linter?: Partial<BiomeConfig['linter']> }[];
}

const config: BiomeConfig = JSON.parse(readFileSync(path.join(root, 'biome.json'), 'utf8'));

/** What must show up in the report: the name of each plugin, and a text for each restriction. */
function configuredRestrictions(): { plugins: string[]; texts: Set<string> } {
  const options = [config, ...config.overrides]
    .flatMap(({ linter }) => Object.values(linter?.rules ?? {}))
    .flatMap((group) => Object.values(group))
    .flatMap((rule) => rule.options ?? []);
  return {
    plugins: config.plugins.map((plugin) =>
      path.basename(typeof plugin === 'string' ? plugin : plugin.path, '.grit'),
    ),
    texts: new Set(
      options.flatMap(({ paths = {}, deniedGlobals = {}, elements = {} }) => [
        ...Object.values(paths),
        ...Object.values(deniedGlobals),
        // Biome leaves the custom text of an element out of its JSON report.
        ...Object.keys(elements).map((element) => `The ${element} element is restricted`),
      ]),
    ),
  };
}

const diagnostics = lintFixtures().filter(({ severity }) => severity !== 'info');
const expected = expectedRules();
const reported = new Map<string, string[]>();
for (const diagnostic of diagnostics) {
  const { path: file, start } = diagnostic.location;
  const line = `${file}:${start?.line ?? 0}`;
  reported.set(line, [...(reported.get(line) ?? []), ruleOf(diagnostic)].toSorted());
}

const problems: string[] = [];
for (const line of new Set([...expected.keys(), ...reported.keys()])) {
  const want = expected.get(line)?.join(', ') ?? 'nothing';
  const got = reported.get(line)?.join(', ') ?? 'nothing';
  if (want !== got) {
    problems.push(`${line}: expected ${want}, Biome reported ${got}`);
  }
}

for (const [index, { linter }] of config.overrides.entries()) {
  if (!linter?.rules) {
    problems.push(
      `biome.json: overrides[${index}] has no linter.rules, so no fixture can cover it`,
    );
  }
}

const { plugins, texts } = configuredRestrictions();
const reportedRules = new Set(diagnostics.map(ruleOf));
const reportedText = diagnostics.map(({ message }) => message).join('\n');
for (const plugin of plugins.filter((name) => !reportedRules.has(name))) {
  problems.push(`The plugin ${plugin} has no fixture that it rejects`);
}
for (const text of [...texts].filter((restriction) => !reportedText.includes(restriction))) {
  problems.push(`No fixture triggers the restriction "${text}"`);
}

if (problems.length > 0) {
  console.error(problems.toSorted().join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    `${reported.size} lines rejected by ${reportedRules.size} rules, covering ${plugins.length} plugins and ${texts.size} restrictions`,
  );
}
