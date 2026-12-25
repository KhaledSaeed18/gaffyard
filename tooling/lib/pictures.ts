/**
 * The settings of the picture comparison, listed a second time (DEC-50), and the pictures themselves:
 * nothing else would notice a missing one of the system that a check does not run on.
 */
import {
  pictureModes,
  picturePlatforms,
  playwrightPictures,
  showcaseLooks,
  vitestComparison,
  vitestPictures,
} from '../visual/settings.ts';
import { agreedListProblems, settingLines } from './agreed-list.ts';

const listedIn = 'tooling/lib/pictures.ts';
const settingsFile = 'tooling/visual/settings.ts';

const agreedSettings: readonly string[] = [
  'playwrightPictures.updateSnapshots: none',
  'playwrightPictures.expect.toHaveScreenshot.threshold: 0.01',
  'playwrightPictures.expect.toHaveScreenshot.maxDiffPixels: 0',
  'vitestPictures.update: none',
  'vitestComparison.comparatorName: pixelmatch',
  'vitestComparison.comparatorOptions.threshold: 0.01',
  'vitestComparison.comparatorOptions.allowedMismatchedPixels: 0',
  'picturePlatforms: linux, darwin',
  'showcaseLooks: northlight, sahra',
  'pictureModes: light, dark',
];

const currentSettings = {
  playwrightPictures,
  vitestPictures,
  vitestComparison,
  picturePlatforms,
  showcaseLooks,
  pictureModes,
};

export function pictureSettingProblems(settings: object = currentSettings): string[] {
  return agreedListProblems(settingsFile, settingLines(settings), agreedSettings, listedIn);
}

/** Text without which a suite would run with the defaults of its tool, or not at all. */
const agreedText: Readonly<Record<string, readonly string[]>> = {
  'vitest.config.ts': ['...vitestPictures,'],
  'apps/web/package.json': ['"test:e2e": "playwright test",'],
  'apps/web/playwright.config.ts': ['...playwrightPictures,', "testMatch: 'visual.spec.ts',"],
  'packages/ui/package.json': ['"test": "vitest run",'],
  'packages/ui/vitest.config.ts': ['...vitestPictures,', '...vitestComparison,'],
};

/** Options that make a comparison say less. They have one place, the file with the settings. */
const looserOption =
  /\b(?:threshold|maxDiffPixels|maxDiffPixelRatio|allowedMismatchedPixels|allowedMismatchedPixelRatio|includeAA|comparator|comparatorName|comparatorOptions|comparators|ignoreSnapshots|updateSnapshots|stylePath)\b|\b(?:mask|clip|update):|\bexpect:(?!\s*\{\s*toMatchScreenshot: \{\s*\.\.\.vitestComparison,)/g;
const comparingFile =
  /^(?:apps\/web\/e2e\/|packages\/ui\/test\/).*\.[cm]?[jt]sx?$|(?:^|\/)(?:playwright|vitest)\.config\.[cm]?[jt]s$/;

export function pictureConfigProblems(
  files: readonly string[],
  read: (file: string) => string,
): string[] {
  const missing = Object.entries(agreedText).flatMap(([file, texts]) => {
    const content = files.includes(file) ? read(file) : '';
    return texts
      .filter((text) => !content.includes(text))
      .map((text) => `${file}: expected the text \`${text}\` (${listedIn})`);
  });
  const looser = files
    .filter((file) => comparingFile.test(file))
    .flatMap((file) =>
      [...read(file).matchAll(looserOption)].map(
        ([option]) => `${file}: "${option}" can hide a difference and belongs in ${settingsFile}`,
      ),
    );
  return [...missing, ...looser];
}

const picture = /^(apps\/web\/e2e|packages\/ui\/test)\/pictures\/([^/]+)\/([^/]+)\.png$/;
const template = /^packages\/ui\/templates\/([^/]+)\.tsx$/;
const largestPicture = 200_000;

/** Each system has the same pictures, each showcase has one for every look and mode, none is large. */
export function pictureFileProblems(
  files: readonly string[],
  sizeOf: (file: string) => number,
): string[] {
  const showcases = files.flatMap((file) => {
    const name = template.exec(file)?.[1];
    return name
      ? showcaseLooks.flatMap((look) => pictureModes.map((mode) => `${name}-${look}-${mode}`))
      : [];
  });
  const pictures = files.filter((file) =>
    /^(?:apps|packages)\/[^/]+\/(?:e2e|test)\/pictures\//.test(file),
  );
  const pages = pictures.flatMap((file) => {
    const [, folder, , name = ''] = picture.exec(file) ?? [];
    return folder === 'apps/web/e2e' ? [name] : [];
  });
  const expected = new Set(
    picturePlatforms.flatMap((platform) => [
      ...pages.map((name) => `apps/web/e2e/pictures/${platform}/${name}.png`),
      ...showcases.map((name) => `packages/ui/test/pictures/${platform}/${name}.png`),
    ]),
  );
  return [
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
