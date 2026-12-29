/**
 * The settings and the list of the pictures, a second time (DEC-50): to compare less, or to drop a
 * picture, takes a change of both files. Also the files of the pictures themselves: nothing else would
 * notice a missing one of the system that a check does not run on.
 */
import {
  exactPicture,
  pagePictures,
  pictureBrowserArguments,
  pictureFiles,
  pictureModes,
  picturePages,
  picturePlatforms,
  pictureScreens,
  pictureSites,
  playwrightPictures,
  showcaseLooks,
  showcasePictures,
  showcaseWidths,
  vitestComparison,
  vitestPictures,
} from '../visual/settings.ts';
import { agreedListProblems, settingLines } from './agreed-list.ts';

const listedIn = 'tooling/lib/pictures.ts';
const settingsFile = 'tooling/visual/settings.ts';

const agreedSettings: readonly string[] = [
  'playwrightPictures.updateSnapshots: none',
  'playwrightPictures.expect.toHaveScreenshot.threshold: 0',
  'playwrightPictures.expect.toHaveScreenshot.maxDiffPixels: 0',
  'exactPicture.fullPage: true',
  'exactPicture.animations: disabled',
  'exactPicture.caret: hide',
  'exactPicture.scale: css',
  'vitestPictures.update: none',
  'vitestComparison.comparatorName: pixelmatch',
  'vitestComparison.comparatorOptions.threshold: 0',
  'vitestComparison.comparatorOptions.includeAA: true',
  'vitestComparison.comparatorOptions.allowedMismatchedPixels: 0',
  'pictureBrowserArguments: --disable-lcd-text, --disable-partial-raster',
  'picturePlatforms: linux, darwin',
  'pictureModes: light, dark',
  'picturePages.home: ',
  'picturePages.sign-in: /sign-in',
  'picturePages.signed-out: /signed-out',
  'picturePages.ops: /ops',
  'picturePages.locations: /admin/locations',
  'picturePages.new-location: /admin/locations/new',
  'picturePages.not-found: /not-a-page',
  'pictureSites: northlight-en, sahra-en, sahra-ar',
  'pictureScreens.phone.width: 360',
  'pictureScreens.phone.height: 740',
  'pictureScreens.phone.isTouch: true',
  'pictureScreens.tablet.width: 768',
  'pictureScreens.tablet.height: 1024',
  'pictureScreens.tablet.isTouch: true',
  'pictureScreens.desktop.width: 1280',
  'pictureScreens.desktop.height: 800',
  'pictureScreens.desktop.isTouch: false',
  'showcaseWidths.data-table-showcase: 800, 360',
  'showcaseWidths.data-table-states: 800',
  'showcaseWidths.error-state-showcase: 800',
  'showcaseWidths.loading-state-showcase: 800',
  'showcaseWidths.money-showcase: 800',
  'showcaseWidths.page-header-showcase: 800, 360',
  'showcaseWidths.status-badge-showcase: 800',
  'showcaseLooks: northlight, sahra',
  // How many pictures the lists above make.
  'pagePictures: 126',
  'showcasePictures: 36',
];

const namesIn = (pictures: readonly { readonly name: string }[]) =>
  new Set(pictures.map(({ name }) => name));

const currentSettings = {
  playwrightPictures,
  exactPicture,
  vitestPictures,
  vitestComparison,
  pictureBrowserArguments,
  picturePlatforms,
  pictureModes,
  picturePages,
  pictureSites,
  pictureScreens,
  showcaseWidths,
  showcaseLooks,
  pagePictures: namesIn(pagePictures).size,
  showcasePictures: namesIn(showcasePictures).size,
};

export function pictureSettingProblems(settings: object = currentSettings): string[] {
  return agreedListProblems(settingsFile, settingLines(settings), agreedSettings, listedIn);
}

/**
 * Text without which a suite would compare less, or would not run at all. Comments do not count. The
 * two suites also count what they compared, each in its own way.
 */
const agreedText: Readonly<Record<string, readonly string[]>> = {
  'package.json': ['"test": "vitest run --coverage",'],
  'vitest.config.ts': [
    '...vitestPictures,',
    "projects: ['{apps,packages}/*/vitest{,.browser}.config.ts', 'tooling/vitest.config.ts'],",
  ],
  'apps/web/package.json': ['"test:e2e": "playwright test",'],
  'apps/web/playwright.config.ts': [
    "testDir: './e2e',",
    "reporter: [['list'], ['./e2e/count-reporter.ts']],",
    '...playwrightPictures,',
    "testMatch: 'visual.spec.ts',",
    'contextOptions: pictureBrowser',
    'launchOptions: { args: [hostRule, ...pictureBrowserArguments] },',
  ],
  'apps/web/e2e/count-reporter.ts': [
    'uncomparedPictures(this.#compared, process.argv.slice(2))',
    "return Promise.resolve({ status: 'failed' });",
  ],
  'apps/web/e2e/visual.spec.ts': [
    'of pagePictures) {',
    'refuseUnaskedUpdate(testInfo.config.updateSnapshots);',
    'await page.clock.setFixedTime(pictureTime);',
    'await expect(page.locator(\'[aria-busy="true"]\')).toHaveCount(0);',
    'await expect(page).toHaveScreenshot(file, { fullPage: true });',
    'await page.screenshot(exactPicture);',
    "expect(isSame, 'the picture is the same byte by byte').toBe(true);",
  ],
  'packages/ui/package.json': ['"test": "vitest run",'],
  'packages/ui/vitest.config.ts': [
    'guardPictures()',
    '...vitestPictures,',
    "include: ['{src,test}/**/*.test.tsx'],",
    'contextOptions: pictureBrowser',
    'launchOptions: { args: [...pictureBrowserArguments] },',
    '...vitestComparison,',
  ],
  'packages/ui/test/showcases.test.tsx': [
    'it.each(showcasePictures)(',
    '.toMatchScreenshot(name);',
    'expect([...compared]).toEqual(showcasePictures.map(({ name }) => name));',
  ],
};

/** Options that make a comparison say less. They have one place, the file with the settings. */
const looserOption =
  /\b(?:threshold|maxDiffPixels|maxDiffPixelRatio|allowedMismatchedPixels|allowedMismatchedPixelRatio|includeAA|comparator|comparatorName|comparatorOptions|comparators|ignoreSnapshots|updateSnapshots(?!\);)|stylePath)\b|\b(?:mask|clip|update):|\bexpect:(?!\s*\{\s*toMatchScreenshot: \{\s*\.\.\.vitestComparison,)/g;
const comparingFile =
  /^(?:apps\/web\/e2e\/|packages\/ui\/(?:src|test)\/).*\.[cm]?[jt]sx?$|(?:^|\/)(?:playwright|vitest(?:\.browser)?)\.config\.[cm]?[jt]s$/;

/** Options of a configuration that leave tests out. The ones in use name the suites that run apart. */
const filterOption =
  /\b(?:grep|grepInvert|testNamePattern|exclude|shard|bail|changed|related|testIgnore(?!: \['server-cache\.spec\.ts', 'visual\.spec\.ts'\],))\b/g;
const picturedConfig = /^(?:apps\/web\/playwright|packages\/ui\/vitest|vitest)\.config\.ts$/;

/** Text in quotes stays, because `'src/**'` starts no comment. */
function withoutComments(source: string): string {
  return source.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (_, text: string | undefined) => text ?? '',
  );
}

export function pictureConfigProblems(
  files: readonly string[],
  read: (file: string) => string,
): string[] {
  const found = (file: string, option: RegExp, problem: string) =>
    [...read(file).matchAll(option)].map(([text]) => `${file}: "${text}" ${problem}`);
  return [
    ...Object.entries(agreedText).flatMap(([file, texts]) => {
      const content = files.includes(file) ? withoutComments(read(file)) : '';
      return texts
        .filter((text) => !content.includes(text))
        .map((text) => `${file}: expected the text \`${text}\` (${listedIn})`);
    }),
    ...files
      .filter((file) => comparingFile.test(file))
      .flatMap((file) =>
        found(file, looserOption, `can hide a difference and belongs in ${settingsFile}`),
      ),
    ...files
      .filter((file) => picturedConfig.test(file))
      .flatMap((file) => found(file, filterOption, 'can leave out tests that compare pictures')),
  ];
}

const largestPicture = 200_000;

/** Each system has every picture of the list and no other, each showcase is in it, none is large. */
export function pictureFileProblems(
  files: readonly string[],
  sizeOf: (file: string) => number,
): string[] {
  const expected = new Set(picturePlatforms.flatMap(pictureFiles));
  const pictures = files.filter((file) =>
    /^(?:apps|packages)\/[^/]+\/(?:e2e|test)\/pictures\//.test(file),
  );
  const showcases = files.flatMap(
    (file) => /^packages\/ui\/templates\/([^/]+)\.tsx$/.exec(file)?.[1] ?? [],
  );
  return [
    ...showcases
      .filter((name) => !Object.hasOwn(showcaseWidths, name))
      .map((name) => `packages/ui/templates/${name}.tsx: has no pictures in ${settingsFile}`),
    ...[...expected]
      .filter((file) => !files.includes(file))
      .map((file) => `${file}: this picture is missing (doc 05, section 8)`),
    ...pictures
      .filter((file) => !expected.has(file))
      .map((file) => `${file}: nothing is compared with this file`),
    ...pictures
      .filter((file) => sizeOf(file) > largestPicture)
      .map((file) => `${file}: a picture has at most ${largestPicture} bytes`),
  ];
}
