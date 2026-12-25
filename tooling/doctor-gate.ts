/**
 * CI gate over `astryx doctor --built . --json`, read from standard input; run from the app folder.
 *
 * Doctor exits 0 on warnings, and an app that uses StyleX can never reach zero of them: it reports
 * each `stylex.create` and the stylesheet with the `@stylex` directive as a "Styling" finding. Its
 * JSON has only the number of findings per category, so this gate counts what is allowed in the
 * source and fails on everything beyond that.
 */
import { globSync, readFileSync } from 'node:fs';
import { text } from 'node:stream/consumers';

interface Check {
  readonly id: string;
  readonly status: string;
  readonly message: string;
}

const purityCheck = 'built-astryx-purity';
/** `src/app/globals.css`, imported by the root layout (rule U5). */
const allowedStylesheets = 1;

const report: { readonly data: { readonly checks: readonly Check[] } } = JSON.parse(
  await text(process.stdin),
);
const { checks } = report.data;

const problems = checks
  .filter(({ id, status }) => status === 'fail' || (status === 'warn' && id !== purityCheck))
  .map(({ id, status, message }) => `${status} ${id}: ${message}`);

const purity = checks.find(({ id }) => id === purityCheck);
if (purity?.status === 'warn') {
  problems.push(...purityProblems(purity.message));
} else if (purity?.status !== 'pass') {
  problems.push(`The source was not inspected: ${purity?.message ?? `no ${purityCheck} check`}`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Doctor gate passed: ${checks.length} checks. ${purity?.message}`);
}

/** The message starts with, for example, `9 findings (Styling 8, Elements 1): …`. */
function purityProblems(message: string): string[] {
  const summary = /^\d+ findings? \(([^)]+)\)/.exec(message)?.[1];
  if (summary === undefined || /went unread|Only the first \d+ files/.test(message)) {
    return [`Findings cannot be counted, so this gate needs an update: ${message}`];
  }
  return summary.split(', ').flatMap((part) => {
    const [, category, count] = /^(.+) (\d+)$/.exec(part) ?? [];
    if (category !== 'Styling') {
      return [`${part}: ${message}`];
    }
    const unexplained = Number(count) - countStylexCreates() - allowedStylesheets;
    return unexplained === 0
      ? []
      : [
          `${unexplained} Styling finding(s) beyond stylex.create and globals.css, such as an inline style, a className or another stylesheet: ${message}`,
        ];
  });
}

function countStylexCreates(): number {
  const comments = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm;
  return globSync('src/**/*.{ts,tsx}')
    .map((file) => readFileSync(file, 'utf8').replace(comments, ''))
    .reduce((count, source) => count + (source.match(/\bstylex\.create\s*\(/g)?.length ?? 0), 0);
}
