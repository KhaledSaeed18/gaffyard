import { describe, expect, it } from 'vitest';
import * as visual from '../visual/settings.ts';
import { pictureConfigProblems, pictureFileProblems, pictureSettingProblems } from './pictures.ts';
import { readRepositoryFile, repositoryFiles } from './repository-files.ts';

const settings = {
  ...visual,
  pagePictures: visual.pagePictures.length,
  showcasePictures: visual.showcasePictures.length,
};

describe('pictureSettingProblems', () => {
  it('accepts the settings of the project', () => {
    expect(pictureSettingProblems()).toEqual([]);
  });

  it('notices a changed number, and an option that is not listed', () => {
    const problems = pictureSettingProblems({
      ...settings,
      playwrightPictures: {
        updateSnapshots: 'none',
        expect: { toHaveScreenshot: { threshold: 0.2, maxDiffPixels: 0, maxDiffPixelRatio: 0.1 } },
      },
    });
    expect(problems).toContainEqual(expect.stringContaining('threshold: 0.2" is not in'));
    expect(problems).toContainEqual(expect.stringContaining('maxDiffPixelRatio: 0.1" is not in'));
  });

  it.each([
    ['a page', { picturePages: { home: '' } }, 'picturePages.not-found: '],
    ['a site', { pictureSites: ['northlight-en', 'sahra-en'] }, 'pictureSites: '],
    [
      'a width',
      { pictureScreens: { ...settings.pictureScreens, tablet: undefined } },
      'pictureScreens.tablet.width: ',
    ],
    ['a mode', { pictureModes: ['light'] }, 'pictureModes: '],
    ['a look', { showcaseLooks: ['sahra'] }, 'showcaseLooks: '],
    [
      'a width of a showcase',
      { showcaseWidths: { ...settings.showcaseWidths, 'data-table-showcase': [800] } },
      'showcaseWidths.data-table-showcase: ',
    ],
  ])('notices that %s is gone from the list', (_, change, line) => {
    expect(pictureSettingProblems({ ...settings, ...change })).toContainEqual(
      expect.stringContaining(`expected "${line}`),
    );
  });

  it('counts the pictures that the lists make', () => {
    expect(pictureSettingProblems({ ...settings, pagePictures: 89 })).toContainEqual(
      expect.stringContaining('expected "pagePictures: 108"'),
    );
    expect(new Set(settings.pictureFiles('linux')).size).toBe(144);
  });
});

describe('pictureConfigProblems', () => {
  const files = repositoryFiles();
  const problemsWith = (changed: string, change: (content: string) => string) =>
    pictureConfigProblems([...new Set([...files, changed])], (file) =>
      file === changed
        ? change(files.includes(file) ? readRepositoryFile(file) : '')
        : readRepositoryFile(file),
    );
  const uiConfig = 'packages/ui/vitest.config.ts';
  const webConfig = 'apps/web/playwright.config.ts';
  const showcases = 'packages/ui/test/showcases.test.tsx';
  const pages = 'apps/web/e2e/visual.spec.ts';

  it('accepts the files of the project', () => {
    expect(pictureConfigProblems(files, readRepositoryFile)).toEqual([]);
  });

  it.each([
    ['vitest.config.ts', '...vitestPictures,', ''],
    ['vitest.config.ts', '{apps,packages}/*/vitest{,.browser}', 'apps/*/vitest{,.browser}'],
    ['vitest.config.ts', 'vitest{,.browser}.config.ts', 'vitest.browser.config.ts'],
    [webConfig, '...playwrightPictures,', ''],
    [webConfig, "testMatch: 'visual.spec.ts',", "testMatch: 'none.ts',"],
    [webConfig, "testMatch: 'visual.spec.ts',", "// testMatch: 'visual.spec.ts',"],
    [webConfig, "testMatch: 'visual.spec.ts',", "/* testMatch: 'visual.spec.ts', */"],
    [webConfig, ", ['./e2e/count-reporter.ts']", ''],
    ['apps/web/package.json', '"playwright test"', '"playwright test --project=browser"'],
    ['packages/ui/package.json', '"vitest run"', '"vitest run src"'],
    [uiConfig, '...vitestComparison,', ''],
    [uiConfig, 'guardPictures()', ''],
    [uiConfig, '...pictureBrowserArguments', ''],
    [webConfig, ', ...pictureBrowserArguments', ''],
    [uiConfig, '{src,test}/**/*.test.tsx', 'src/**/*.test.tsx'],
    [showcases, 'it.each(showcasePictures)(', 'it.each(showcasePictures.slice(0, 1))('],
    [showcases, 'it.each(showcasePictures)(', 'it.skip.each(showcasePictures)('],
    [showcases, '.toMatchScreenshot(name);', '.toBeVisible();'],
    [pages, 'of pagePictures)', 'of pagePictures.slice(0, 1))'],
    [pages, 'toBe(true);\n', 'toBeDefined();\n'],
  ])('notices in %s that %j became %j', (file, from, to) => {
    expect(readRepositoryFile(file)).toContain(from);
    expect(problemsWith(file, (content) => content.replace(from, to))).toContainEqual(
      expect.stringContaining(`${file}: expected the text`),
    );
  });

  it.each([showcases, pages])('notices that %s is gone', (gone) => {
    expect(
      pictureConfigProblems(
        files.filter((file) => file !== gone),
        readRepositoryFile,
      ),
    ).toContainEqual(expect.stringContaining(`${gone}: expected the text`));
  });

  it.each([
    [webConfig, "updateSnapshots: 'all'"],
    [webConfig, 'ignoreSnapshots: true'],
    [webConfig, 'expect: {}'],
    [webConfig, 'grep: /home/'],
    [webConfig, 'grepInvert: /home/'],
    [webConfig, "testIgnore: 'visual.spec.ts'"],
    [pages, '{ maxDiffPixelRatio: 0.1 }'],
    [pages, '{ mask: [page.locator("table")] }'],
    [uiConfig, "update: 'new'"],
    [uiConfig, "exclude: ['test/showcases.test.tsx']"],
    [uiConfig, 'testNamePattern: /Money/'],
    ['vitest.config.ts', 'testNamePattern: /Money/'],
    [showcases, '{ comparatorOptions: {} }'],
    ['packages/ui/src/Money.test.tsx', '{ allowedMismatchedPixels: 9 }'],
    ['packages/domain/vitest.config.ts', 'update: true'],
    ['apps/web/vitest.browser.config.ts', 'update: true'],
  ])('notices in %s the option %s', (file, option) => {
    const problems = problemsWith(file, (content) => `${content}\n${option}`);
    expect(problems).toEqual([expect.stringContaining(`${file}: "`)]);
  });
});

describe('pictureFileProblems', () => {
  const files = [
    ...Object.keys(settings.showcaseWidths).map((name) => `packages/ui/templates/${name}.tsx`),
    'packages/ui/templates/money-showcase.doc.mjs',
    ...settings.picturePlatforms.flatMap(settings.pictureFiles),
  ];
  const small = () => 10_000;

  it('accepts a complete set', () => {
    expect(pictureFileProblems(files, small)).toEqual([]);
  });

  it.each([
    'apps/web/e2e/pictures/linux/home-sahra-ar-dark-360.png',
    'apps/web/e2e/pictures/darwin/home-sahra-ar-dark-360.png',
    'packages/ui/test/pictures/linux/money-showcase-sahra-dark-800.png',
  ])('notices that %s is missing', (missing) => {
    const problems = pictureFileProblems(
      files.filter((file) => file !== missing),
      small,
    );
    expect(problems).toEqual([expect.stringContaining(`${missing}: this picture is missing`)]);
  });

  it.each([
    'apps/web/e2e/pictures/win32/home-sahra-ar-dark-360.png',
    'apps/web/e2e/pictures/linux/home-sahra-ar-dark-360.webp',
    'packages/ui/test/pictures/linux/gone-showcase-sahra-dark-800.png',
  ])('notices that nothing is compared with %s', (file) => {
    const problems = pictureFileProblems([...files, file], small);
    expect(problems).toEqual([expect.stringContaining(`${file}: nothing is compared`)]);
  });

  it('notices a showcase without pictures', () => {
    const file = 'packages/ui/templates/new-showcase.tsx';
    expect(pictureFileProblems([...files, file], small)).toEqual([
      expect.stringContaining(`${file}: has no pictures`),
    ]);
  });

  it('notices a large picture', () => {
    expect(pictureFileProblems(files, () => 200_001)).toHaveLength(288);
  });
});
