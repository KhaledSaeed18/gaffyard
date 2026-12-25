import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const repositoryRoot = path.join(import.meta.dirname, '../..');

/** Tracked files and new ones that are not ignored, with paths relative to the root. */
export function repositoryFiles(): string[] {
  const files = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: repositoryRoot, encoding: 'utf8' },
  )
    .split('\0')
    // A deleted file stays in the index until it is staged.
    .filter((file) => file !== '' && existsSync(path.join(repositoryRoot, file)));
  if (files.length === 0) {
    throw new Error('git lists no files, so there is nothing to check');
  }
  return files;
}

export function readRepositoryFile(file: string): string {
  return readFileSync(path.join(repositoryRoot, file), 'utf8');
}

export function repositoryFileSize(file: string): number {
  return statSync(path.join(repositoryRoot, file)).size;
}

/** Ends a check: prints the problems and fails, or prints what was checked. */
export function report(problems: readonly string[], success: string): void {
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(success);
  }
}
