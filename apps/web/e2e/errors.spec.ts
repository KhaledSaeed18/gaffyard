import { expect, type Page, test } from '@playwright/test';
import { cutOffTexts, expectHydrated, sites } from './sites';

const secret = 'relation "orders" does not exist';

/**
 * Makes the browser refuse one text while React puts it into the document, so the part of the site with
 * that text fails to render. The app needs no way to fail on purpose for this.
 */
async function refuse(page: Page, text: string) {
  await page.evaluate(
    ({ refused, message }) => {
      const setter = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent')?.set;
      if (!setter) {
        throw new Error('textContent has no setter');
      }
      Object.assign(window, { isRefusing: true });
      const check = (value: unknown) => {
        if (value === refused && 'isRefusing' in window && window.isRefusing) {
          throw new Error(message);
        }
      };
      // React uses the first for a text that is alone in its element, and the second for any other.
      Object.defineProperty(Node.prototype, 'textContent', {
        ...Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'),
        set(value) {
          check(value);
          setter.call(this, value);
        },
      });
      const createTextNode = document.createTextNode.bind(document);
      document.createTextNode = (value) => {
        check(value);
        return createTextNode(value);
      };
    },
    { refused: text, message: secret },
  );
}
const allow = (page: Page) => page.evaluate(() => Object.assign(window, { isRefusing: false }));

for (const site of sites) {
  const { tenant, locale, dir, error, accountText, signedOut } = site;
  const start = async (page: Page, text: string) => {
    await page.goto(`${tenant.origin}/${locale}`);
    await expectHydrated(page);
    await refuse(page, text);
    await page.getByRole('link', { name: site.areas.account, exact: true }).click();
    await expect(page.locator('h1:visible')).toHaveText(error.title);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('html')).toHaveAttribute('dir', dir);
    expect(await page.locator('body').innerText()).not.toContain('orders');
  };

  test(`${tenant.name} in ${locale}: a page that fails leaves its shell, and can be tried again`, async ({
    page,
  }) => {
    await start(page, accountText);
    await expect(page.locator('[role="main"]:visible')).toContainText(error.title);
    await expect(page.getByText(signedOut)).toBeVisible();

    await allow(page);
    await page.getByRole('button', { name: error.retry }).click();
    await expect(page.locator('[role="main"]:visible')).toContainText(accountText);
    await expect(page.locator('h1:visible')).toHaveText(site.areas.account);
  });

  test(`${tenant.name} in ${locale}: the page for signing in that fails fits on a phone`, async ({
    page,
  }) => {
    await page.goto(`${tenant.origin}/${locale}/signed-out`);
    await expectHydrated(page);
    await refuse(page, site.signIn.notice);
    await page.getByRole('main').getByRole('link', { name: site.signIn.title }).click();
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(error.title);
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 640 });
      expect(await cutOffTexts(page), `at ${width}`).toEqual([]);
    }
  });

  test(`${tenant.name} in ${locale}: a shell that fails leaves a page to try again`, async ({
    page,
  }) => {
    await start(page, signedOut);
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(page).toHaveTitle(error.title);

    await allow(page);
    await page.getByRole('button', { name: error.retry }).click();
    await expect(page.getByText(signedOut)).toBeVisible();
    await expect(page.locator('h1:visible')).toHaveText(site.areas.account);
  });
}
