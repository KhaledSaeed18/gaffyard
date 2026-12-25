import { describe, expect, it } from 'vitest';
import { globalStylesheet, stylesheetProblems } from './stylesheets.ts';

const valid = `/* Why. */
@import "@astryxdesign/core/reset.css";
@import "@astryxdesign/core/astryx.css";
@import "@astryxdesign/theme-butter/fonts.css";
@import "@astryxdesign/theme-chocolate/fonts.css";
@import "@astryxdesign/theme-gothic/fonts.css";
@import "@astryxdesign/theme-matcha/fonts.css";
@import "@astryxdesign/theme-neutral/fonts.css";
@import "@astryxdesign/theme-stone/fonts.css";
@import "@astryxdesign/theme-y2k/fonts.css";

@stylex;
`;

describe('stylesheetProblems', () => {
  it('accepts the one stylesheet, the generated one and those of the tests', () => {
    const files = [
      globalStylesheet,
      'apps/web/src/themes/gaffyard/gaffyard.css',
      'packages/ui/test/stylex.css',
      'tooling/lint-fixtures/apps/web/src/app/colors.css',
      'apps/web/src/app/page.tsx',
    ];
    expect(stylesheetProblems(files, valid)).toEqual([]);
  });

  it.each([
    'apps/web/src/app/other.css',
    'apps/web/src/themes/gaffyard/extra.css',
    'apps/web/src/themes/gaffyard/gaffyard.scss',
    'apps/web/src/features/orders/orders.module.css',
    'packages/ui/src/money.SCSS',
    'packages/ui/src/money.sass',
    'packages/ui/src/money.less',
    'packages/ui/src/money.pcss',
    'packages/ui/src/money.styl',
  ])('rejects the file %s', (file) => {
    expect(stylesheetProblems([globalStylesheet, file], valid)).toEqual([
      expect.stringContaining(file),
    ]);
  });

  it.each([
    ['a rule', `${valid}.card { opacity: 0; }`],
    ['a custom property', `${valid}:root { --color-accent: red; }`],
    ['a second import', `@import "./other.css";\n${valid}`],
    ['a layer on an import', valid.replace('reset.css"', 'reset.css" layer(a)')],
    ['the CSS of a theme', valid.replace('stone/fonts.css', 'stone/theme.css')],
    ['a missing import', valid.replace('@import "@astryxdesign/core/astryx.css";', '')],
    ['no StyleX directive', valid.replace('@stylex;', '')],
    ['the wrong order', valid.replace('reset', 'x').replace('astryx.css', 'reset.css')],
    ['a rule between comments', `${valid}/* a */ a { order: 1 } /* b */`],
  ])('rejects %s in globals.css', (_name, css) => {
    expect(stylesheetProblems([globalStylesheet], css)).toHaveLength(1);
  });
});
