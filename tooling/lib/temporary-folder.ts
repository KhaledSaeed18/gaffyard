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
      removeIfPossible(path.join(parent, name));
    }
  }
  return mkdtempSync(path.join(parent, `gaffyard-${process.pid}-${purpose}-`));
}

/** On a shared machine the folder can be that of another user, which must not fail a gate. */
function removeIfPossible(folder: string): void {
  try {
    rmSync(folder, { recursive: true, force: true });
  } catch {
    // It stays for its owner to delete.
  }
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
