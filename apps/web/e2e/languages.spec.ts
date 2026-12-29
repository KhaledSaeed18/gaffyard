import { devices, expect, type Page, test } from '@playwright/test';
import {
  areas,
  choose,
  collectProblems,
  expectHydrated,
  northlight,
  plainText,
  sahra,
  signInPages,
  sites,
} from './sites';

const alternates = (page: Page) =>
  page
    .locator('link[rel="alternate"][hreflang]')
    .evaluateAll((links) =>
      links.map((link) => [link.getAttribute('hreflang'), link.getAttribute('href')]),
    );

for (const site of sites) {
  const { tenant, locale } = site;
  const name = `${tenant.name} in ${locale}`;
  const home = `${tenant.origin}/${locale}`;

  test(`${name} shows its texts, dates and amounts`, async ({ page }) => {
    await page.goto(home);
    await expect(page.getByText(site.tagline)).toBeVisible();
    // The browser has the text of the server: a difference would be in the console, see tenants.spec.ts.
    const rate = page.getByText(site.exampleRate).locator('..');
    const shown = plainText((await rate.textContent()) ?? '');
    expect(shown).toBe(`${site.exampleRate}${site.price}${site.rental}`);
  });

  test(`${name} tells search engines about its languages and no others`, async ({ page }) => {
    await page.goto(home);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      site.description,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', home);
    const { languages, origin, defaultLocale } = tenant;
    expect(await alternates(page)).toEqual([
      ...languages.map((language) => [language, `${origin}/${language}`]),
      ['x-default', `${origin}/${defaultLocale}`],
    ]);
  });

  test(`${name} has a 404 page in its language`, async ({ page }) => {
    const response = await page.goto(`${home}/not-a-page`);
    expect(response?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('html')).toHaveAttribute('dir', site.dir);
    await expect(page.getByRole('heading', { level: 1, name: site.notFound })).toBeVisible();
    await expect(page).toHaveTitle(`${site.notFound} · ${tenant.name}`);
    await page.getByRole('link', { name: site.goHome }).click();
    await expect(page).toHaveURL(home);
    await expect(page.getByRole('heading', { level: 1, name: tenant.name })).toBeVisible();
  });
}

test('the answer for / depends on the tenant and on nothing else', async ({ request }) => {
  for (const { origin, defaultLocale } of [northlight, sahra]) {
    const { host } = new URL(origin);
    for (const language of ['en', 'ar', 'fr']) {
      const response = await request.get('/', {
        headers: { host, 'accept-language': language, cookie: `NEXT_LOCALE=${language}` },
        maxRedirects: 0,
      });
      expect(response.status()).toBe(307);
      expect(response.headers().location).toBe(`/${defaultLocale}`);
    }
  }
});

test('no page sets a cookie or depends on the language of the browser', async ({ request }) => {
  for (const { tenant, locale } of sites) {
    const { host } = new URL(tenant.origin);
    for (const path of ['/', `/${locale}`, `/${locale}/sign-in`, `/${locale}/not-a-page`]) {
      const headers = { host, 'accept-language': 'ar' };
      const response = await request.get(path, { headers, maxRedirects: 0 });
      expect(response.headers(), path).not.toHaveProperty('set-cookie');
      expect(response.headers().vary ?? '', path).not.toMatch(/accept-language|cookie|\*/i);
    }
  }
});

test('a language that the tenant does not offer is a 404 in its own language', async ({ page }) => {
  for (const { origin, path, lang } of [
    { origin: northlight.origin, path: '/ar', lang: 'en' },
    { origin: northlight.origin, path: '/ar/orders', lang: 'en' },
    { origin: northlight.origin, path: '/fr', lang: 'en' },
    { origin: sahra.origin, path: '/fr', lang: 'ar' },
  ]) {
    const response = await page.goto(`${origin}${path}`);
    expect(response?.status(), path).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
  }
});

test('the language switch keeps the page and the colour mode', async ({ page, context }) => {
  await choose('light', context, sahra.origin);
  const problems = collectProblems(page);
  await page.goto(`${sahra.origin}/ar`);
  await expectHydrated(page);
  for (const { from, to, dir } of [
    { from: 'اللغة', to: 'English', dir: 'ltr' },
    { from: 'Language', to: 'العربية', dir: 'rtl' },
  ]) {
    const link = page.getByRole('group', { name: from }).getByRole('link', { name: to });
    await link.click();
    const locale = dir === 'rtl' ? 'ar' : 'en';
    await expect(page).toHaveURL(`${sahra.origin}/${locale}`);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', locale);
    await expect(html).toHaveAttribute('dir', dir);
    await expect(html).toHaveAttribute('data-gy-mode', 'light');
    await expect(html).toHaveAttribute('data-astryx-theme', `tenant-sahra-${locale}`);
    await expect(page.locator('body')).toHaveCSS('background-color', sahra.background.light);
  }
  expect(problems).toEqual([]);
});

test('a tenant with one language has no language switch', async ({ page }) => {
  await page.goto(`${northlight.origin}/en`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Language' })).toHaveCount(0);
});

/** Stands in for a pseudo-locale: a text that comes from no catalogue stays in Latin letters. */
test('everything on an Arabic page is Arabic', async ({ page }) => {
  const shells = areas.flatMap((area) => [`/ar/${area}`, `/ar/${area}/not-a-page`]);
  for (const path of [
    '/ar',
    '/ar/not-a-page',
    ...signInPages.map((name) => `/ar/${name}`),
    ...shells,
  ]) {
    await page.goto(`${sahra.origin}${path}`);
    await expectHydrated(page);
    const texts = await page.evaluate(() => {
      const found: string[] = [document.title];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const { parentElement, textContent } = walker.currentNode;
        if (!parentElement?.closest('script, style, next-route-announcer')) {
          found.push(textContent ?? '');
        }
      }
      for (const element of document.body.querySelectorAll('*')) {
        for (const name of ['aria-label', 'aria-description', 'title', 'alt', 'placeholder']) {
          found.push(element.getAttribute(name) ?? '');
        }
      }
      return found;
    });
    expect(texts.join(' ')).toMatch(/\p{Script=Arabic}/u);
    const allowed = [sahra.name, 'English'];
    const latin = texts
      .map((text) => allowed.reduce((rest, name) => rest.replaceAll(name, ''), text))
      .filter((text) => /\p{Script=Latin}/u.test(text));
    expect(latin, path).toEqual([]);
  }
});

test('Astryx has its own texts in Arabic and is mirrored', async ({ page }) => {
  const iconSide = async (path: string, newTab: string) => {
    await page.goto(`${sahra.origin}${path}`);
    const link = page.locator('a[target="_blank"]');
    await expect(link).toContainText(newTab);
    return link.evaluate((element) => {
      const icon = element.querySelector('svg')?.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return icon && icon.x + icon.width / 2 < box.x + box.width / 2 ? 'left' : 'right';
    });
  };
  const [, english, arabic] = sites;
  expect(await iconSide('/en', english.newTab)).toBe('right');
  expect(await iconSide('/ar', arabic.newTab)).toBe('left');
});

test('an amount keeps its order inside an Arabic sentence', async ({ page }) => {
  await page.goto(`${sahra.origin}/ar`);
  const amount = page.locator('span').filter({ hasText: /^\D*485\.00\D*$/ });
  await expect(amount.last()).toHaveCSS('unicode-bidi', 'plaintext');
  const positions = await amount.last().evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const node = walker.nextNode();
    const text = node?.textContent ?? '';
    const middle = (start: number, end: number) => {
      const range = document.createRange();
      if (node) {
        range.setStart(node, start);
        range.setEnd(node, end);
      }
      const { x, width } = range.getBoundingClientRect();
      return x + width / 2;
    };
    const digits = text.indexOf('485.00');
    const currency = text.indexOf('د');
    return {
      first: middle(digits, digits + 1),
      last: middle(digits + 5, digits + 6),
      currency: middle(currency, currency + 1),
    };
  });
  // The digits read from left to right, and the currency follows them, which is on their left.
  expect(positions.first).toBeLessThan(positions.last);
  expect(positions.currency).toBeLessThan(positions.first);
});

test('only an Arabic page loads the Arabic font, and all fonts are our own', async ({ page }) => {
  const fonts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') {
      fonts.push(request.url());
    }
  });
  const arabicFonts = () => fonts.filter((url) => /fustat-arabic/.test(url));
  await page.goto(`${sahra.origin}/en`, { waitUntil: 'networkidle' });
  expect(fonts.length).toBeGreaterThan(0);
  // The name of the language in the switch is Arabic. It has the font of the system.
  expect(arabicFonts()).toEqual([]);
  await page.goto(`${sahra.origin}/ar`, { waitUntil: 'networkidle' });
  expect(arabicFonts().length).toBeGreaterThan(0);
  expect(fonts.filter((url) => !url.startsWith(`${sahra.origin}/_next/`))).toEqual([]);
  await expect(page.locator('body')).toHaveCSS('font-variant-ligatures', 'no-common-ligatures');
});

/** For these screens Astryx repeats the font tokens of a theme, so the Arabic font could get lost. */
test('an Arabic page has the Arabic font on a phone too', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await context.newPage();
  await page.goto(`${sahra.origin}/ar`);
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
  await expect(page.getByText('معدات السينما والصوت والصورة للإيجار.')).toHaveCSS(
    'font-family',
    /^Figtree, Fustat, /,
  );
  await context.close();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`pictures of both directions in ${colorScheme} mode`, async ({ page, context }, info) => {
    await choose(colorScheme, context, sahra.origin);
    await page.setViewportSize({ width: 900, height: 520 });
    for (const locale of ['en', 'ar']) {
      await page.goto(`${sahra.origin}/${locale}`, { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.screenshot({ path: info.outputPath(`sahra-${locale}-${colorScheme}.png`) });
    }
  });
}
