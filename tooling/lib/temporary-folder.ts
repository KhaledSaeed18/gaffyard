import { mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ownName = /^gaffyard-(\d+)-/;

/**
 * A new folder for one run. The caller deletes it, in a `finally` or an `afterEach`. Neither runs in a
 * process that is killed, which Turborepo does with the other tasks when one fails, so the folders of
 * processes that no longer exist are deleted here first.
 */
export function temporaryFolder(purpose: string): string {
  // The real path, because macOS has its temporary folder behind a link.
  const parent = realpathSync(tmpdir());
  for (const name of readdirSync(parent)) {
    const owner = ownName.exec(name)?.[1];
    if (owner && !isRunning(Number(owner))) {
      rmSync(path.join(parent, name), { recursive: true, force: true });
    }
  }
  return mkdtempSync(path.join(parent, `gaffyard-${process.pid}-${purpose}-`));
}

function isRunning(processId: number): boolean {
  try {
    // Signal 0 only asks whether the process exists.
    process.kill(processId, 0);
    return true;
  } catch (error) {
    // Without the right to signal it, it exists and belongs to another user.
    return error instanceof Error && 'code' in error && error.code === 'EPERM';
  }
}
