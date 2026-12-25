import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { refuseUnaskedUpdate } from '../../../tooling/visual/guards.ts';
import { exactPicture, pagePictures } from '../../../tooling/visual/settings.ts';
import { comparedPicture } from './count-reporter';
import { choose, expectHydrated, sites } from './sites';

/**
 * Every page in `picturePages` is compared with a picture of it: each site and language, in light and
 * dark, at the three widths of rule U12. How to add a page: doc 05, section 8.
 */
for (const { name, path, site: siteName, mode, width, height, isTouch } of pagePictures) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, isMobile: isTouch, hasTouch: isTouch });

    test('looks like its picture', async ({ context, page }, testInfo) => {
      refuseUnaskedUpdate(testInfo.config.updateSnapshots);
      const site = sites.find(({ tenant, locale }) => `${tenant.slug}-${locale}` === siteName);
      if (!site) {
        throw new Error(`No site is called ${siteName}`);
      }
      const { origin } = site.tenant;
      await choose(mode, context, origin);
      await page.goto(`${origin}/${site.locale}${path}`, { waitUntil: 'networkidle' });
      await expectHydrated(page);
      await page.evaluate(() => document.fonts.ready);

      const file = `${name}.png`;
      await expect(page).toHaveScreenshot(file, { fullPage: true });
      const exact = await page.screenshot(exactPicture);
      const isSame = exact.equals(
        readFileSync(testInfo.snapshotPath(file, { kind: 'screenshot' })),
      );
      if (!isSame) {
        const again: boolean[] = [];
        for (let n = 0; n < 5; n += 1) {
          const shot = await page.screenshot(exactPicture);
          again.push(shot.equals(readFileSync(testInfo.snapshotPath(file, { kind: 'screenshot' }))));
        }
        console.log(`EXPERIMENT ${name} again: ${again.join(' ')}`);
        writeFileSync(testInfo.outputPath(`${name}-exact.png`), exact);
      }
      expect(isSame, 'the picture is the same byte by byte').toBe(true);
      testInfo.annotations.push({ type: comparedPicture, description: name });
    });
  });
}
