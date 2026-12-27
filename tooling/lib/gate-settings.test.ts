import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import knip from '../../knip.json' with { type: 'json' };
import manifest from '../../package.json' with { type: 'json' };
import turbo from '../../turbo.json' with { type: 'json' };
import {
  agreedTextProblems,
  checkScriptProblems,
  gateEnvironmentProblems,
  knipKeyProblems,
  knipProblems,
  lighthouseExceptionProblems,
  lighthouseProblems,
  nestedTurboProblems,
  turboProblems,
} from './gate-settings.ts';
import { lighthouseSettings } from './lighthouse.ts';
import { liftedLimits, unmeasuredPages } from './lighthouse-exceptions.ts';

const { check } = manifest.scripts;
const problemsOf = (command: string) => checkScriptProblems({ scripts: { check: command } });

describe('checkScriptProblems', () => {
  it('accepts the script of the project', () => {
    expect(checkScriptProblems(manifest)).toEqual([]);
  });

  it.each(['themes', 'budgets', 'test:e2e'])('notices that %s is gone', (task) => {
    expect(problemsOf(check.replace(` ${task}`, ''))).toEqual([
      expect.stringContaining(`expected "${task}"`),
    ]);
  });

  it.each([
    ['is missing', ''],
    ['does not fail', `${check} || true`],
    ['has an option', `${check} --continue`],
    ['has a task that is not listed', `${check} extra`],
  ])('notices that the script %s', (_name, command) => {
    expect(problemsOf(command)).not.toEqual([]);
  });
});

describe('knipProblems', () => {
  it('accepts the settings of the project', () => {
    expect(knipProblems(knip)).toEqual([]);
  });

  it.each([
    ['an ignored file', { ...knip, ignore: ['apps/web/src/unused.ts'] }],
    ['an ignored dependency', { ...knip, ignoreDependencies: ['zod'] }],
    ['a rule that is off', { ...knip, rules: { exports: 'off' } }],
    [
      'an ignored issue',
      { ...knip, ignoreIssues: { ...knip.ignoreIssues, 'apps/web/src/proxy.ts': ['exports'] } },
    ],
    [
      'another entry',
      { ...knip, workspaces: { ...knip.workspaces, 'apps/web': { entry: ['src/**'] } } },
    ],
  ])('notices %s', (_name, config) => {
    expect(knipProblems(config)).not.toEqual([]);
  });
});

describe('knipKeyProblems', () => {
  it('accepts a manifest without settings of knip, and no other', () => {
    const problems = knipKeyProblems([
      { file: 'package.json', content: manifest },
      { file: 'apps/web/package.json', content: { knip: { ignore: ['src/unused.ts'] } } },
    ]);
    expect(problems).toEqual([expect.stringContaining('apps/web/package.json: ')]);
  });
});

describe('nestedTurboProblems', () => {
  it('accepts the configuration in the root and no other', () => {
    expect(nestedTurboProblems(['turbo.json', 'apps/web/my-turbo.json'])).toEqual([]);
    expect(
      nestedTurboProblems(['apps/web/turbo.json', 'packages/ui/turbo.jsonc', 'turbo.jsonc']),
    ).toHaveLength(3);
  });
});

describe('turboProblems', () => {
  const change = (task: string, value: object) => ({
    ...turbo,
    tasks: { ...turbo.tasks, [task]: value },
  });

  it('accepts the settings of the project', () => {
    expect(turboProblems(turbo)).toEqual([]);
  });

  it.each([
    ['narrower inputs of a root task', change('//#themes', { inputs: ['package.json'] })],
    ['other inputs of a package task', change('budgets', { ...turbo.tasks.budgets, inputs: [] })],
    ['a dependency that is gone', change('budgets', { ...turbo.tasks.budgets, dependsOn: [] })],
    [
      'a variable that is gone',
      change('build', { ...turbo.tasks.build, env: turbo.tasks.build.env.slice(1) }),
    ],
    [
      'a variable that a task gets without it counting',
      change('build', { ...turbo.tasks.build, passThroughEnv: ['DEFAULT_TENANT'] }),
    ],
    [
      'a file that no longer counts for every task',
      { ...turbo, globalDependencies: ['tooling/**'] },
    ],
    ['other outputs', change('build', { ...turbo.tasks.build, outputs: ['.next/**'] })],
    ['no files that count for every task', { ...turbo, globalDependencies: undefined }],
    [
      'a variable that counts for no task',
      { ...turbo, globalPassThroughEnv: [...turbo.globalPassThroughEnv, 'DEFAULT_TENANT'] },
    ],
  ])('notices %s', (_name, config) => {
    expect(turboProblems(config)).not.toEqual([]);
  });
});

describe('lighthouseProblems', () => {
  const changed = (from: string, to: string) =>
    lighthouseProblems(JSON.parse(JSON.stringify(lighthouseSettings).replace(from, to)));

  it('accepts the settings of the project', () => {
    expect(lighthouseProblems(lighthouseSettings)).toEqual([]);
  });

  it.each([
    ['a lower score', '"accessibility":1', '"accessibility":0.9'],
    ['a longer time', '"largest-contentful-paint":2500', '"largest-contentful-paint":4000'],
    ['fewer runs', '"runs":3', '"runs":1'],
    ['a shorter wait', '"millisecondsForPort":30000', '"millisecondsForPort":300'],
    ['a longer wait', '"millisecondsForPort":30000', '"millisecondsForPort":600000'],
    ['another way to measure', '"devtools"', '"provided"'],
    ['a faster processor', '"cpuSlowdownMultiplier":4', '"cpuSlowdownMultiplier":1'],
    ['a faster network', '"downloadThroughputKbps":1474.56', '"downloadThroughputKbps":9000'],
    ['a page that is gone', '"sahra/ar":"public",', ''],
  ])('notices %s', (_name, from, to) => {
    expect(changed(from, to)).not.toEqual([]);
  });
});

describe('lighthouseExceptionProblems', () => {
  const changed = (from: string, to: string) => {
    const text = JSON.stringify([liftedLimits, unmeasuredPages]);
    expect(text).toContain(from);
    const [lifted, unmeasured] = JSON.parse(text.replace(from, to));
    return lighthouseExceptionProblems(lifted, unmeasured);
  };

  it('accepts the exceptions of the project', () => {
    expect(lighthouseExceptionProblems(liftedLimits, unmeasuredPages)).toEqual([]);
  });

  it.each([
    ['a page more', '"pages":[', '"pages":["northlight/en/ops",'],
    ['another page', '"sahra/ar/admin/locations"', '"sahra/ar/account"'],
    ['a page less', '"sahra/ar/admin/locations",', ''],
    ['a limit more', '"lifts":[', '"lifts":["largest-contentful-paint",'],
    ['a limit less', '"performance",', ''],
    ['a later date', '"until":"2027-03-31"', '"until":"2027-06-30"'],
    ['a page more that is not measured', '"page":"northlight', '"page":"sahra'],
    ['a later date there', '(M8).","until":"2027-03-31"', '(M8).","until":"2027-06-30"'],
  ])('notices %s', (_name, from, to) => {
    expect(changed(from, to)).not.toEqual([]);
  });

  it('notices a second entry', () => {
    const second = { pages: ['sahra/en'], lifts: [], reason: '', until: '2027-03-31' };
    expect(lighthouseExceptionProblems([...liftedLimits, second], unmeasuredPages)).toEqual([
      expect.stringContaining('lifted for sahra/en until 2027-03-31'),
    ]);
  });
});

describe('agreedTextProblems', () => {
  const read = (file: string) =>
    readFileSync(path.join(import.meta.dirname, '../..', file), 'utf8');

  it('accepts the files of the project', () => {
    expect(agreedTextProblems(read)).toEqual([]);
  });

  it.each([
    ['tooling/check-lighthouse.ts', '{ ...phone, port,', '{ ...phone, throttling: {}, port,'],
    ['tooling/check-lighthouse.ts', 'checkPages(new Date())', "checkPages(new Date('2027-01-01'))"],
    ['tooling/check-lighthouse.ts', 'exceptionFor(page, now)', 'exceptionFor(page, new Date(0))'],
    ['package.json', 'turbo run lighthouse"', 'turbo run lint"'],
    ['apps/web/next.config.ts', 'minChunkSize: 6000 }', 'minChunkSize: 5000 }'],
    ['apps/web/next.config.ts', 'minChunkSize: 6000 }', 'minChunkSize: 10_000 }'],
    ['apps/web/next.config.ts', 'minChunkSize: 6000 }', 'minChunkSize: 10000 }'],
  ])('notices in %s that "%s" became "%s"', (file, from, to) => {
    expect(read(file)).toContain(from);
    const changed = (name: string) => (name === file ? read(name).replace(from, to) : read(name));
    expect(agreedTextProblems(changed)).toEqual([expect.stringContaining(`${file}: `)]);
  });
});

describe('gateEnvironmentProblems', () => {
  const read = (file: string) =>
    readFileSync(path.join(import.meta.dirname, '../..', file), 'utf8');

  it('accepts the Lighthouse gate of the project', () => {
    expect(gateEnvironmentProblems(read)).toEqual([]);
  });

  it.each([
    ['tooling/check-lighthouse.ts', 'const day = process.env.TODAY;'],
    ['tooling/lib/lighthouse-exceptions.ts', "import { env } from 'node:process';"],
    ['tooling/lib/repository-files.ts', "const day = process['env'].TODAY;"],
  ])('notices in %s: %s', (file, line) => {
    const changed = (name: string) => (name === file ? `${read(name)}${line}\n` : read(name));
    expect(gateEnvironmentProblems(changed)).toEqual([expect.stringContaining(`${file}: `)]);
  });
});
