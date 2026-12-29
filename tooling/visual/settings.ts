/**
 * Which pictures there are, and how the two suites compare them: Playwright for pages, Vitest for the
 * showcases of `packages/ui`. `pnpm check` compares this file with a second list in
 * `tooling/lib/pictures.ts`, and allows none of the options anywhere else (DEC-50).
 */

/** Largest colour difference of one pixel that counts as equal, from 0 to 1. Playwright's default is 0.2. */
const threshold = 0;
const differentPixels = 0;

/** For the top level of `playwright.config.ts`. A picture that is missing is a failure, never written. */
export const playwrightPictures = {
  updateSnapshots: 'none',
  expect: { toHaveScreenshot: { threshold, maxDiffPixels: differentPixels } },
} as const;

/**
 * For `page.screenshot()`: the options `toHaveScreenshot` uses itself. Playwright passes over pixels
 * that look like the smooth edge of a shape, and has no option against it, so the pages are compared
 * byte by byte too.
 */
export const exactPicture = {
  fullPage: true,
  animations: 'disabled',
  caret: 'hide',
  scale: 'css',
} as const;

/** For `test` in the Vitest configurations: that of the package, and that of the root for `pnpm test`. */
export const vitestPictures = { update: 'none' } as const;

/** For `test.browser.expect.toMatchScreenshot` in the configuration of `packages/ui`. */
export const vitestComparison = {
  comparatorName: 'pixelmatch',
  // `includeAA` compares the pixels at the smooth edge of a shape too, such as a rounded corner.
  comparatorOptions: { threshold, includeAA: true, allowedMismatchedPixels: differentPixels },
} as const;

/** What the browser says about its user. Fixed, so that a picture depends on nothing of the machine. */
export const pictureBrowser = {
  locale: 'en-US',
  timezoneId: 'UTC',
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
} as const;

/**
 * For the start of the browser. Linux draws text with coloured edges, for the subpixels of a screen, and
 * they are not the same on every run. Without them it draws grey edges, as macOS does (DEC-50).
 *
 * When a part of the page changes, Chromium draws only that part again, over the old one. The smooth
 * edges in it then differ a little from those of a page that is drawn at once (DEC-50).
 */
export const pictureBrowserArguments = ['--disable-lcd-text', '--disable-partial-raster'] as const;

/** Systems that draw text differently, so each has pictures of its own: CI and the development machine. */
export const picturePlatforms = ['linux', 'darwin'] as const;
export const pictureModes = ['light', 'dark'] as const;

/** Name of each page and its path below the language. */
export const picturePages = {
  home: '',
  'sign-in': '/sign-in',
  'signed-out': '/signed-out',
  ops: '/ops',
  locations: '/admin/locations',
  'new-location': '/admin/locations/new',
  'not-found': '/not-a-page',
} as const;
/** Tenant and language, as in `apps/web/e2e/sites.ts`. */
export const pictureSites = ['northlight-en', 'sahra-en', 'sahra-ar'] as const;
/** The three widths of rule U12. The first two have a coarse pointer, for which controls are larger. */
export const pictureScreens = {
  phone: { width: 360, height: 740, isTouch: true },
  tablet: { width: 768, height: 1024, isTouch: true },
  desktop: { width: 1280, height: 800, isTouch: false },
} as const;

/** Each template of `packages/ui` and the widths it is shown at. 360 px is for what changes its layout. */
export const showcaseWidths = {
  'data-table-showcase': [800, 360],
  'data-table-states': [800],
  'error-state-showcase': [800],
  'loading-state-showcase': [800],
  'money-showcase': [800],
  'page-header-showcase': [800, 360],
  'status-badge-showcase': [800],
} as const;
export const showcaseLooks = ['northlight', 'sahra'] as const;

/** Every picture of a page, with what is needed to take it. */
export const pagePictures = Object.values(pictureScreens).flatMap((screen) =>
  Object.entries(picturePages).flatMap(([page, path]) =>
    pictureSites.flatMap((site) =>
      pictureModes.map((mode) => ({
        ...screen,
        path,
        site,
        mode,
        name: `${page}-${site}-${mode}-${screen.width}`,
      })),
    ),
  ),
);

/** Every picture of a showcase, with what is needed to take it. */
export const showcasePictures = Object.entries(showcaseWidths).flatMap(([showcase, widths]) =>
  widths.flatMap((width) =>
    showcaseLooks.flatMap((look) =>
      pictureModes.map((mode) => ({
        showcase,
        width,
        look,
        mode,
        name: `${showcase}-${look}-${mode}-${width}`,
      })),
    ),
  ),
);

/** The files of one system, with paths from the root. */
export function pictureFiles(platform: (typeof picturePlatforms)[number]): string[] {
  return [
    ...pagePictures.map(({ name }) => `apps/web/e2e/pictures/${platform}/${name}.png`),
    ...showcasePictures.map(({ name }) => `packages/ui/test/pictures/${platform}/${name}.png`),
  ];
}
