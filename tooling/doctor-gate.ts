/**
 * CI gate over `astryx doctor --built` (DEC-22). Doctor exits 0 on warnings, so its report is read
 * here. Runs in the app folder after `next build`; the doctor command is the `doctor:report` script.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { countStylexCreates, doctorProblems } from './lib/doctor.ts';
import { report } from './lib/repository-files.ts';

if (existsSync('.next/BUILD_ID')) {
  const { status, stdout, stderr, error } = spawnSync(
    'pnpm',
    ['--silent', 'run', 'doctor:report'],
    {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  const stylexCreates = globSync('src/**/*.{ts,tsx}')
    .map((file) => countStylexCreates(readFileSync(file, 'utf8')))
    .reduce((sum, count) => sum + count, 0);
  const problems = doctorProblems(stdout ?? '', stylexCreates);
  if (status !== 0) {
    problems.unshift(`Doctor itself failed with exit code ${status}: ${error ?? stderr}`);
  }
  report(problems, `Doctor gate passed, with ${stylexCreates} stylex.create in the app`);
} else {
  report(['There is no production build in .next: run `pnpm build` first'], '');
}
