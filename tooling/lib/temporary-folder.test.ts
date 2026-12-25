import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { temporaryFolder } from './temporary-folder.ts';

it('deletes what a killed process left behind, and no folder in use', () => {
  const inUse = temporaryFolder('test');
  const { pid } = spawnSync(process.execPath, ['--version']);
  const leftBehind = path.join(path.dirname(inUse), `gaffyard-${pid}-test-abc`);
  mkdirSync(path.join(leftBehind, 'x'), { recursive: true });
  const next = temporaryFolder('test');
  try {
    expect(existsSync(leftBehind)).toBe(false);
    expect(existsSync(inUse)).toBe(true);
  } finally {
    for (const folder of [inUse, next, leftBehind]) {
      rmSync(folder, { recursive: true, force: true });
    }
  }
});
