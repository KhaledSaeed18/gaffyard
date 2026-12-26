import { expect, type Locator, type Page, test } from '@playwright/test';
import { areas, choose, collectProblems, expectHydrated, northlight, sahra, sites } from './sites';

const visibleMain = (page: Page) => page.locator('[role="main"]:visible');
/** The language is in the document only after React has started, because it knows the query. */
const inSwitch = (page: Page | Locator, group: string, language: string) =>
  page.getByRole('group', { name: group }).getByRole('link', { name: language });

for (const site of sites) {
  const { tenant, locale } = site;
  const home = `${tenant.origin}/${locale}`;
  const name = `${tenant.name} in ${locale}`;

  for (const mode of ['light', 'dark'] as const) {
    test(`${name}: every shell has its landmarks, title and marked page in ${mode} mode`, async ({
      page,
      context,
    }) => {
      await choose(mode, context, tenant.origin);
      for (const area of ['', ...areas] as const) {
        await page.goto(area ? `${home}/${area}` : home);
        await expectHydrated(page);
        await expect(page.locator('html')).toHaveAttribute('data-gy-mode', mode);
        await expect(page.getByRole('main')).toHaveCount(1);
        // The other areas have their switches in the side bar.
        await expect(page.getByRole('contentinfo')).toHaveCount(area ? 0 : 1);
        await expect(page.getByRole('navigation').first()).toBeVisible();
        const title = area ? `${site.areas[area]} · ${tenant.name}` : site.title;
        await expect(page).toHaveTitle(title);
        const marked = page.getByRole('navigation').locator('a[aria-current="page"]');
        await expect(marked).toHaveCount(1);
        await expect(marked).toHaveAttribute('href', new URL(page.url()).pathname);
        const robots = page.locator('meta[name="robots"]');
        await (area
          ? expect(robots).toHaveAttribute('content', 'noindex, nofollow')
          : expect(robots).toHaveCount(0));
      }
    });
  }

  test(`${name}: an unknown page stays in the shell of its area`, async ({ page }) => {
    for (const area of areas) {
      const response = await page.goto(`${home}/${area}/not/a-page`);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1, name: site.notFound })).toBeVisible();
      await expect(page).toHaveTitle(`${site.notFound} · ${tenant.name}`);
      await expect(page.locator('[aria-current="page"]')).toHaveCount(0);
      await page.getByRole('link', { name: site.goHome }).click();
      await expect(page).toHaveURL(`${home}/${area}`);
      // The same shell, so only the heading says that this is another page.
      await expect(page.locator('h1:visible')).toBeFocused();
      await expect(page.locator('h1:visible')).toHaveText(site.areas[area]);
    }
  });

  test(`${name}: the keyboard gets past the navigation and to another area`, async ({ page }) => {
    await page.goto(home);
    await expectHydrated(page);
    await page.keyboard.press('Tab');
    const skip = page.locator(':focus');
    await expect(skip).toHaveAttribute('href', /^#/);
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(visibleMain(page)).toBeFocused();

    await page.reload();
    await expectHydrated(page);
    // The skip link, the name of the tenant, the home page, the account.
    for (let press = 0; press < 4; press += 1) {
      await page.keyboard.press('Tab');
    }
    await expect(page.locator(':focus')).toHaveText(site.areas.account);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`${home}/account`);
    await expect(page.locator('h1:visible')).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(home);
    await expect(page.locator('h1:visible')).toBeFocused();
  });

  test(`${name}: the command palette goes to a page`, async ({ page }) => {
    await page.goto(`${home}/ops`);
    await expectHydrated(page);
    await page.keyboard.press('ControlOrMeta+k');
    const palette = page.getByRole('dialog', { name: site.search });
    await expect(palette).toBeVisible();
    await page.keyboard.type(site.areas.admin);
    await expect(palette.getByRole('option')).toHaveCount(1);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`${home}/admin`);
    await expect(page.locator('h1:visible')).toHaveText(site.areas.admin);
    await expect(page.locator('h1:visible')).toBeFocused();
  });

  test(`${name}: on a phone the navigation is in a drawer and nothing is cut off`, async ({
    page,
  }) => {
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 740 });
      for (const area of ['', ...areas]) {
        await page.goto(`${home}/${area}`.replace(/\/$/, ''));
        await expectHydrated(page);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${area} at ${width}`).toBe(0);
      }
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(`${home}/ops/not-a-page`);
    await expectHydrated(page);
    await page.locator('button[aria-controls][aria-expanded="false"]').first().click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await drawer.getByRole('link', { name: site.overview }).click();
    await expect(page).toHaveURL(`${home}/ops`);
    await expect(drawer).toBeHidden();
    await expect(page.locator('h1:visible')).toHaveText(site.areas.ops);
    await expect(page.locator('h1:visible')).toBeFocused();
  });
}

test.describe('the language switch', () => {
  const pages = ['', ...areas, 'ops/not-a-page'];

  test('keeps the page and the query in both directions, with a click', async ({ page }) => {
    const problems = collectProblems(page);
    for (const path of pages) {
      const address = (locale: string) => `${sahra.origin}/${locale}${path && `/${path}`}?q=a&n=1`;
      await page.goto(address('en'));
      await expectHydrated(page);
      const toArabic = inSwitch(page, 'Language', 'العربية');
      await expect(toArabic).toHaveAttribute('href', /^\/ar.*\?q=a&n=1$/);
      await toArabic.click();
      await expect(page).toHaveURL(address('ar'));
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('h1:visible')).toBeFocused();
      await inSwitch(page, 'اللغة', 'English').click();
      await expect(page).toHaveURL(address('en'));
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    }
    expect(problems.filter((text) => !text.includes('status of 404'))).toEqual([]);
  });

  test('is in the HTML with the right page, for a browser without scripts', async ({ request }) => {
    for (const area of areas) {
      const { host } = new URL(sahra.origin);
      const html = await (await request.get(`/en/${area}`, { headers: { host } })).text();
      expect(html).toContain(`href="/ar/${area}"`);
    }
  });

  /**
   * With Next.js's default the English page would get the Arabic stylesheet, and a page would load the
   * scripts of the areas it links to. The size budgets do not see either (DEC-54).
   */
  test('loads no other language and no other area ahead of time', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (request) => urls.push(request.url().replace(sahra.origin, '')));
    for (const [path, others] of [
      ['/en', /^\/(?:ar|en\/(?:account|ops|admin))\b|sahra\.ar-/],
      ['/en/ops', /^\/(?:ar|en\/(?:account|admin))\b|^\/en\?|sahra\.ar-/],
      ['/ar/account', /^\/(?:en|ar\/(?:ops|admin))\b|^\/ar\?|sahra\.en-/],
    ] as const) {
      urls.length = 0;
      await page.goto(`${sahra.origin}${path}`, { waitUntil: 'networkidle' });
      await page.locator('a:has(> bdi[lang], bdi[lang])').last().scrollIntoViewIfNeeded();
      // Next.js waits before it loads what has come into view.
      await page.waitForTimeout(1000);
      expect(urls.length).toBeGreaterThan(5);
      expect(
        urls.filter((url) => others.test(url)),
        path,
      ).toEqual([]);
    }
  });
});

test('the storefront does not mention the staff areas', async ({ page }) => {
  await page.goto(`${northlight.origin}/en`);
  await expect(page.locator('a[href*="/ops"], a[href*="/admin"]')).toHaveCount(0);
});
