export const globalStylesheet = 'apps/web/src/app/globals.css';

/** Written by `astryx theme build` and kept in sync by `check-themes.ts`. No page loads it (DEC-36). */
const generatedStylesheet = 'apps/web/src/themes/gaffyard/gaffyard.css';

/** Not part of the app: the stylesheet of the browser tests, and files that break rules on purpose. */
const otherStylesheets = /^(?:packages\/ui\/test\/stylex\.css$|tooling\/lint-fixtures\/)/;

/** In this order: Astryx's reset, its components, the fonts of the theme presets, and the place where StyleX puts the project's CSS. */
const allowedStatements = [
  '@import "@astryxdesign/core/reset.css";',
  '@import "@astryxdesign/core/astryx.css";',
  ...['butter', 'chocolate', 'gothic', 'matcha', 'neutral', 'stone', 'y2k'].map(
    (theme) => `@import "@astryxdesign/theme-${theme}/fonts.css";`,
  ),
  '@stylex;',
].join(' ');

/** Rule U5: there is one stylesheet, and it only loads Astryx, fonts and StyleX. */
export function stylesheetProblems(files: readonly string[], globalCss: string): string[] {
  const problems = files
    .filter((file) => /\.(?:css|scss|sass|less|pcss|styl)$/i.test(file))
    .filter((file) => file !== globalStylesheet && file !== generatedStylesheet)
    .filter((file) => !otherStylesheets.test(file))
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
