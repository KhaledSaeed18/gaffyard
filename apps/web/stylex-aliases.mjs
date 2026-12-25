import path from 'node:path';

/**
 * The `@/*` alias of tsconfig.json for StyleX, which resolves `*.stylex.ts` imports itself. Built
 * from the working directory: Turbopack evaluates PostCSS configs under a virtual root, where a path
 * based on the file location does not exist.
 */
export const stylexAliases = { '@/*': [path.join(process.cwd(), 'src/*')] };
