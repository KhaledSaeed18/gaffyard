/**
 * How the two suites compare pictures: Playwright for pages, Vitest for the showcases of `packages/ui`.
 * `pnpm check` compares this file with a second list in `tooling/lib/pictures.ts`, and allows none of
 * these options anywhere else (DEC-50).
 */

/** Largest colour difference of one pixel that counts as equal, from 0 to 1. Playwright's default is 0.2. */
const threshold = 0.01;
const differentPixels = 0;

/** For the top level of `playwright.config.ts`. A picture that is missing is a failure, never written. */
export const playwrightPictures = {
  updateSnapshots: 'none',
  expect: { toHaveScreenshot: { threshold, maxDiffPixels: differentPixels } },
} as const;

/** For `test` in the Vitest configurations: that of the package, and that of the root for `pnpm test`. */
export const vitestPictures = { update: 'none' } as const;

/** For `test.browser.expect.toMatchScreenshot` in the configuration of `packages/ui`. */
export const vitestComparison = {
  comparatorName: 'pixelmatch',
  comparatorOptions: { threshold, allowedMismatchedPixels: differentPixels },
} as const;

/** What the browser says about its user. Fixed, so that a picture depends on nothing of the machine. */
export const pictureBrowser = {
  locale: 'en-US',
  timezoneId: 'UTC',
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
} as const;

/** Systems that draw text differently, so each has pictures of its own: CI and the development machine. */
export const picturePlatforms = ['linux', 'darwin'] as const;
export const showcaseLooks = ['northlight', 'sahra'] as const;
export const pictureModes = ['light', 'dark'] as const;
