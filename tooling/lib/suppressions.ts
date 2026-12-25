/**
 * Searched anywhere in the text of a file, whatever the comment around it looks like: Biome and
 * TypeScript also accept a directive on a later line of a block comment. Each pattern has one letter
 * in brackets, so that this file does not match itself.
 */
const bans: readonly { readonly pattern: RegExp; readonly message: string }[] = [
  { pattern: /biome-ignor[e]/gi, message: 'Biome suppressions are not allowed (rule T9)' },
  { pattern: /@ts-ignor[e]/gi, message: 'ts-ignore is not allowed (rule T2)' },
  { pattern: /@ts-nochec[k]/gi, message: 'ts-nocheck is not allowed (rule T2)' },
  {
    // The reason stands on the same line and inside the comment.
    pattern: /@ts-expect-erro[r](?![^\w\n*]*\w[^\n*]{9})/gi,
    message: 'ts-expect-error needs a reason on the same line (rule T2)',
  },
  {
    pattern: /\/\/\/\s*<referenc[e][^\n>]*\blib\b/gi,
    message: 'a lib reference changes the types of a whole package: set `lib` in its tsconfig',
  },
  {
    pattern: /\b(?:v8|c8|istanbul|node:coverage)\s+(?:ignor[e]|disabl[e])/gi,
    message: 'coverage exclusions are not allowed',
  },
  {
    pattern: /@(?:publi[c]|knipignor[e])\b/gi,
    message: 'this tag hides an unused export from knip and is not allowed',
  },
];

/** Every comment in the text that would switch a check off, as `line: message`. */
export function findSuppressions(text: string): string[] {
  return bans
    .flatMap(({ pattern, message }) =>
      [...text.matchAll(pattern)].map(({ index }) => ({
        line: text.slice(0, index).split('\n').length,
        message,
      })),
    )
    .toSorted((a, b) => a.line - b.line)
    .map(({ line, message }) => `${line}: ${message}`);
}
