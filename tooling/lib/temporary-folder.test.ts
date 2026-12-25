import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { temporaryFolder } from './temporary-folder.ts';

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

function newFolder(): string {
  const folder = temporaryFolder('test');
  folders.push(folder);
  return folder;
}

/** A folder of a process that has ended, with a file in it. */
function leftBehindIn(parent: string): string {
  const { pid } = spawnSync(process.execPath, ['--version']);
  const folder = path.join(parent, `gaffyard-${pid}-test-abc`);
  folders.push(folder);
  mkdirSync(folder);
  writeFileSync(path.join(folder, 'file'), '');
  return folder;
}

it('deletes what a killed process left behind, and no folder in use', () => {
  const inUse = newFolder();
  const leftBehind = leftBehindIn(path.dirname(inUse));
  newFolder();
  expect(existsSync(leftBehind)).toBe(false);
  expect(existsSync(inUse)).toBe(true);
});

it('leaves a folder that it may not delete', () => {
  const inUse = newFolder();
  const leftBehind = leftBehindIn(path.dirname(inUse));
  chmodSync(leftBehind, 0o500);
  try {
    expect(newFolder()).not.toBe('');
    expect(existsSync(leftBehind)).toBe(true);
  } finally {
    chmodSync(leftBehind, 0o700);
  }
});
