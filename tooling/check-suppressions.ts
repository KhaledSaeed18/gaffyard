/**
 * No rule is switched off inside a file (doc 05, G5). Fails on every suppression comment of Biome,
 * TypeScript, knip and the coverage tool. The one exception is `@ts-expect-error` with a reason
 * (rule T2), which TypeScript itself reports once it is no longer needed.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const checkedFiles = /\.(?:[cm]?[jt]sx?|css|grit|jsonc?|ya?ml|html)$/;
// The fixtures contain violations on purpose.
const skippedFiles = /^(?:tooling\/lint-fixtures\/|pnpm-lock\.yaml$)/;

const comment = String.raw`(?:\/\/|\/\*|<!--|#|^\s*\*).*?`;
const shortestReason = 10;

const bans: readonly { readonly pattern: RegExp; readonly message: string }[] = [
  { pattern: new RegExp(`${comment}biome-ignore`), message: 'biome-ignore is not allowed' },
  { pattern: new RegExp(`${comment}@ts-ignore`), message: '@ts-ignore is not allowed' },
  { pattern: new RegExp(`${comment}@ts-nocheck`), message: '@ts-nocheck is not allowed' },
  {
    pattern: new RegExp(`${comment}@ts-expect-error(?!\\W*\\w.{${shortestReason - 1},})`),
    message: '@ts-expect-error needs a reason on the same line',
  },
  {
    pattern: new RegExp(`${comment}(?:v8|c8|istanbul|node:coverage) (?:ignore|disable)`),
    message: 'coverage exclusions are not allowed',
  },
  {
    pattern: new RegExp(`${comment}@(?:public|knipignore)\\b`),
    message: 'this tag hides an unused export from knip and is not allowed',
  },
];

const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  {
    cwd: root,
    encoding: 'utf8',
  },
)
  .split('\0')
  .filter((file) => checkedFiles.test(file) && !skippedFiles.test(file))
  // A deleted file stays in the index until it is staged.
  .filter((file) => existsSync(path.join(root, file)));

const problems = files.flatMap((file) =>
  readFileSync(path.join(root, file), 'utf8')
    .split('\n')
    .flatMap((line, index) =>
      bans
        .filter(({ pattern }) => pattern.test(line))
        .map(({ message }) => `${file}:${index + 1}: ${message}`),
    ),
);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`No suppressions in ${files.length} files`);
}
