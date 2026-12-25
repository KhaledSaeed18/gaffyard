import { readdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { pictureModes } from '../../../tooling/visual/settings.ts';
import { choose, expectHydrated, sites } from './sites';

/**
 * Every page here is compared with a picture of it: each site and language, in light and dark, at the
 * three widths of rule U12. A new page needs one line, and then `pnpm pictures:update` (doc 05).
 */
const pages = [
  { name: 'home', path: '' },
  { name: 'not-found', path: '/not-a-page' },
] as const;

/** A phone, a tablet and a desktop. The first two have a coarse pointer, for which controls are larger. */
const screens = [
  { width: 360, height: 740, isTouch: true },
  { width: 768, height: 1024, isTouch: true },
  { width: 1280, height: 800, isTouch: false },
] as const;

const cases = screens.map((screen) => ({
  ...screen,
  pictures: pages.flatMap((page) =>
    sites.flatMap((site) =>
      pictureModes.map((mode) => ({
        ...page,
        site,
        mode,
        file: `${page.name}-${site.tenant.slug}-${site.locale}-${mode}-${screen.width}.png`,
      })),
    ),
  ),
}));

for (const { width, height, isTouch, pictures } of cases) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height }, isMobile: isTouch, hasTouch: isTouch });

    for (const { path: pagePath, site, mode, file } of pictures) {
      test(file, async ({ context, page }) => {
        const { origin } = site.tenant;
        await choose(mode, context, origin);
        await page.goto(`${origin}/${site.locale}${pagePath}`, { waitUntil: 'networkidle' });
        await expectHydrated(page);
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(file, { fullPage: true });
      });
    }
  });
}

/** `pnpm repository` compares the pictures of the two systems with each other. */
test('no picture is left over from a page that is gone', () => {
  const expected = cases.flatMap(({ pictures }) => pictures.map(({ file }) => file));
  const files = readdirSync(path.join(import.meta.dirname, 'pictures', process.platform));
  expect(files.filter((file) => !expected.includes(file))).toEqual([]);
});
