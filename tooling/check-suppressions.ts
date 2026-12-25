/**
 * No rule is switched off inside a file (rules T2 and T9). The one exception is an expected type
 * error with a reason, which TypeScript itself reports once it is no longer needed.
 */
import { readRepositoryFile, report, repositoryFiles } from './lib/repository-files.ts';
import { findSuppressions } from './lib/suppressions.ts';

const checkedFiles = /\.(?:[cm]?[jt]sx?|css|grit|jsonc?|ya?ml|html)$/;
// These fixtures contain violations on purpose.
const skippedFiles = /^(?:tooling\/lint-fixtures\/|pnpm-lock\.yaml$)/;

const files = repositoryFiles().filter(
  (file) => checkedFiles.test(file) && !skippedFiles.test(file),
);
const problems = files.flatMap((file) =>
  findSuppressions(readRepositoryFile(file)).map((problem) => `${file}:${problem}`),
);
report(problems, `No suppressions in ${files.length} files`);
