import { describe, expect, it } from 'vitest';
import { pictureConfigProblems, pictureFileProblems, pictureSettingProblems } from './pictures.ts';
import { readRepositoryFile, repositoryFiles } from './repository-files.ts';

describe('pictureSettingProblems', () => {
  it('accepts the settings of the project', () => {
    expect(pictureSettingProblems()).toEqual([]);
  });

  it('notices a changed number, and an option that is not listed', () => {
    const problems = pictureSettingProblems({
      playwrightPictures: {
        updateSnapshots: 'none',
        expect: { toHaveScreenshot: { threshold: 0.2, maxDiffPixels: 0, maxDiffPixelRatio: 0.1 } },
      },
    });
    expect(problems).toContainEqual(expect.stringContaining('threshold: 0.2" is not in'));
    expect(problems).toContainEqual(expect.stringContaining('maxDiffPixelRatio: 0.1" is not in'));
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

  it('accepts the files of the project', () => {
    expect(pictureConfigProblems(files, readRepositoryFile)).toEqual([]);
  });

  it.each([
    ['vitest.config.ts', '...vitestPictures,', ''],
    ['apps/web/playwright.config.ts', '...playwrightPictures,', ''],
    ['apps/web/playwright.config.ts', "testMatch: 'visual.spec.ts',", "testMatch: 'none.ts',"],
    ['apps/web/package.json', '"playwright test"', '"playwright test --project=browser"'],
    ['packages/ui/package.json', '"vitest run"', '"vitest run src"'],
    ['packages/ui/vitest.config.ts', '...vitestComparison,', ''],
  ])('notices in %s that %j became %j', (file, from, to) => {
    expect(problemsWith(file, (content) => content.replace(from, to))).toContainEqual(
      expect.stringContaining(`${file}: expected the text`),
    );
  });

  it.each([
    ['apps/web/playwright.config.ts', "updateSnapshots: 'all'"],
    ['apps/web/playwright.config.ts', 'ignoreSnapshots: true'],
    ['apps/web/playwright.config.ts', 'expect: {}'],
    ['apps/web/e2e/visual.spec.ts', '{ maxDiffPixelRatio: 0.1 }'],
    ['apps/web/e2e/visual.spec.ts', '{ mask: [page.locator("table")] }'],
    ['packages/ui/vitest.config.ts', "update: 'new'"],
    ['packages/ui/test/showcases.test.tsx', '{ comparatorOptions: {} }'],
    ['packages/domain/vitest.config.ts', 'update: true'],
  ])('notices in %s the option %s', (file, option) => {
    const problems = problemsWith(file, (content) => `${content}\n${option}`);
    expect(problems).toEqual([expect.stringContaining(`${file}: "`)]);
  });
});

describe('pictureFileProblems', () => {
  const showcase = ['northlight-light', 'northlight-dark', 'sahra-light', 'sahra-dark'];
  const files = [
    'packages/ui/templates/money-showcase.tsx',
    'packages/ui/templates/money-showcase.doc.mjs',
    ...['linux', 'darwin'].flatMap((platform) => [
      `apps/web/e2e/pictures/${platform}/home-360.png`,
      ...showcase.map((look) => `packages/ui/test/pictures/${platform}/money-showcase-${look}.png`),
    ]),
  ];
  const small = () => 10_000;

  it('accepts a complete set', () => {
    expect(pictureFileProblems(files, small)).toEqual([]);
  });

  it.each([
    'apps/web/e2e/pictures/linux/home-360.png',
    'apps/web/e2e/pictures/darwin/home-360.png',
    'packages/ui/test/pictures/linux/money-showcase-sahra-dark.png',
  ])('notices that %s is missing', (missing) => {
    const problems = pictureFileProblems(
      files.filter((file) => file !== missing),
      small,
    );
    expect(problems).toEqual([expect.stringContaining(`${missing}: this picture is missing`)]);
  });

  it.each([
    'apps/web/e2e/pictures/win32/home-360.png',
    'apps/web/e2e/pictures/linux/home-360.webp',
    'packages/ui/test/pictures/linux/gone-showcase-sahra-dark.png',
  ])('notices that nothing is compared with %s', (file) => {
    const problems = pictureFileProblems([...files, file], small);
    expect(problems).toEqual([expect.stringContaining(`${file}: nothing is compared`)]);
  });

  it('notices a large picture', () => {
    expect(pictureFileProblems(files, () => 200_001)).toHaveLength(10);
  });
});
