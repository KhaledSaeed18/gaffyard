export const globalStylesheet = 'apps/web/src/app/globals.css';

/** Not part of the app: the stylesheet of the browser tests, and files that break rules on purpose. */
const otherStylesheets = /^(?:packages\/ui\/test\/stylex\.css$|tooling\/lint-fixtures\/)/;

/** In this order: Astryx's reset, its components, and the place where StyleX puts the project's CSS. */
const allowedStatements = [
  '@import "@astryxdesign/core/reset.css";',
  '@import "@astryxdesign/core/astryx.css";',
  '@stylex;',
].join(' ');

/** Rule U5: there is one stylesheet, and it only loads Astryx and StyleX. */
export function stylesheetProblems(files: readonly string[], globalCss: string): string[] {
  const problems = files
    .filter((file) => /\.(?:css|scss|sass|less|pcss|styl)$/i.test(file))
    .filter((file) => file !== globalStylesheet && !otherStylesheets.test(file))
    .map((file) => `${file}: no stylesheet besides ${globalStylesheet} (rule U5)`);
  const statements = globalCss
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (statements !== allowedStatements) {
    problems.push(
      `${globalStylesheet}: may contain only comments and "${allowedStatements}" (rule U5)`,
    );
  }
  return problems;
}
