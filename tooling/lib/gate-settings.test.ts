import { describe, expect, it } from 'vitest';
import knip from '../../knip.json' with { type: 'json' };
import manifest from '../../package.json' with { type: 'json' };
import { checkScriptProblems, knipProblems } from './gate-settings.ts';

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
