import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { workflowProblems } from './ci-workflow.ts';

describe('workflowProblems', () => {
  const file = '.github/workflows/ci.yml';
  const workflow = readFileSync(path.join(import.meta.dirname, '../..', file), 'utf8');

  it('accepts the workflow of the project, whatever its comments say', () => {
    expect(workflowProblems(() => workflow)).toEqual([]);
    expect(workflowProblems(() => `# Another comment\n\n${workflow}`)).toEqual([]);
  });

  it.each([
    [
      'a Lighthouse job that may fail',
      '    name: Lighthouse\n',
      '    name: Lighthouse\n    continue-on-error: true\n',
    ],
    [
      'a last step that may fail',
      '      - env:\n          GATES:',
      '      - continue-on-error: true\n        env:\n          GATES:',
    ],
    ['a result that is written down', /\$\{\{ needs\.gates\.result \}\}/, 'success'],
    ['more permissions', 'contents: read', 'contents: write'],
    ['a command that is only a comment', '      - run: pnpm lighthouse', '      # pnpm lighthouse'],
    ['a job that nobody waits for', 'needs: [gates, lighthouse]', 'needs: [gates]'],
    ['a last job that is skipped', 'if: always()', 'if: success()'],
    ['a result that does not count', '"$LIGHTHOUSE" = success', '"$LIGHTHOUSE" != x'],
    ['a line at the end', /$/, '    continue-on-error: true\n'],
  ])('notices %s', (_name, from, to) => {
    const changed = workflow.replace(from, () => to);
    expect(changed).not.toBe(workflow);
    expect(workflowProblems(() => changed)).toEqual([expect.stringContaining(`${file}: `)]);
  });
});
