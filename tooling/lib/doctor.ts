interface Check {
  readonly id: string;
  readonly status: string;
  readonly message: string;
}

const purityCheck = 'built-astryx-purity';
const passingStatuses: ReadonlySet<string> = new Set(['pass', 'info']);
/** `src/app/globals.css`, imported by the root layout (rule U5). */
const allowedStylesheets = 1;

/**
 * What is wrong in a report of `astryx doctor --built --json`. Doctor reports each `stylex.create`
 * and the stylesheet with the `@stylex` directive as a "Styling" finding, and its JSON has only the
 * number of findings per category. So what is allowed is counted in the source, and everything beyond
 * that number is a problem. Output that this function does not know is a problem too (DEC-22).
 */
export function doctorProblems(output: string, stylexCreates: number): string[] {
  const checks = readChecks(output);
  if (checks === undefined) {
    return [
      `Doctor's report has an unknown format, so this gate needs an update: ${output.slice(0, 500)}`,
    ];
  }
  const problems = checks
    .filter(({ id, status }) => id !== purityCheck && !passingStatuses.has(status))
    .map(({ id, status, message }) => `${status} ${id}: ${message}`);
  const purity = checks.find(({ id }) => id === purityCheck);
  if (purity?.status === 'warn') {
    problems.push(...purityProblems(purity.message, stylexCreates));
  } else if (purity?.status !== 'pass') {
    problems.push(
      `The source was not inspected: ${purity ? `${purity.status} ${purity.message}` : `no ${purityCheck} check`}`,
    );
  }
  return problems;
}

function readChecks(output: string): readonly Check[] | undefined {
  try {
    const checks: unknown = JSON.parse(output)?.data?.checks;
    return Array.isArray(checks) && checks.length > 0 && checks.every(isCheck) ? checks : undefined;
  } catch {
    return undefined;
  }
}

function isCheck(value: unknown): value is Check {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'status' in value &&
    typeof value.status === 'string' &&
    'message' in value &&
    typeof value.message === 'string'
  );
}

/** The message starts with, for example, `9 findings (Styling 8, Icons 1): …`. */
function purityProblems(message: string, stylexCreates: number): string[] {
  const summary = /^\d+ findings? \(([^)]+)\)/.exec(message)?.[1];
  if (summary === undefined || /went unread|Only the first \d+ files/.test(message)) {
    return [`Findings cannot be counted, so this gate needs an update: ${message}`];
  }
  return summary.split(', ').flatMap((part) => {
    const [, category, count] = /^(.+) (\d+)$/.exec(part) ?? [];
    if (category !== 'Styling') {
      return [`${part}: ${message}`];
    }
    const unexplained = Number(count) - stylexCreates - allowedStylesheets;
    return unexplained === 0
      ? []
      : [
          `${unexplained} Styling finding(s) beyond stylex.create and globals.css, such as an inline style, a className or another stylesheet: ${message}`,
        ];
  });
}

export function countStylexCreates(source: string): number {
  const comments = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm;
  return source.replace(comments, '').match(/\bstylex\.create\s*\(/g)?.length ?? 0;
}
