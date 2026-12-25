import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';

const northlight = {
  name: 'Northlight Cine Rental',
  origin: 'http://northlight.gaffyard.example:3300',
  price: '$485.00',
  accent: 'rgb(29, 78, 216)',
};
const sahra = {
  name: 'Sahra Studio Rentals',
  origin: 'http://sahra.gaffyard.example:3300',
  price: 'AED 485.00',
  accent: 'rgb(15, 118, 110)',
};

for (const { name, origin, price, accent } of [northlight, sahra]) {
  test(`${name} has its own name, currency, accent and page attributes`, async ({
    page,
    context,
  }) => {
    // The accent has another shade in dark mode, and the default mode of Sahra is dark.
    await context.addCookies([{ name: 'gy-mode', value: 'light', url: origin }]);
    await page.goto(origin);
    await expect(page).toHaveURL(`${origin}/en`);
    await expect(page).toHaveTitle(name);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(page.getByText(price)).toBeVisible();
    const rate = page.getByText('Example day rate').locator('..');
    await expect(rate).toHaveCSS('border-inline-start-color', accent);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${origin}/en`);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${name} has no accessibility violations in ${colorScheme} mode`, async ({
      page,
      context,
    }) => {
      await context.addCookies([{ name: 'gy-mode', value: colorScheme, url: origin }]);
      for (const path of ['/en', '/en/not-a-page']) {
        await page.goto(`${origin}${path}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core') });
        const violations = await page.evaluate(async () => {
          const results = await window.axe.run();
          return results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target)}`);
        });
        expect(violations, path).toEqual([]);
      }
    });
  }

  test(`${name} breaks no rule of the Content-Security-Policy and hydrates cleanly`, async ({
    page,
  }) => {
    const reports: string[] = [];
    page.on('console', (message) => reports.push(message.text()));
    page.on('pageerror', (error) => reports.push(String(error)));
    await page.goto(`${origin}/en`, { waitUntil: 'networkidle' });
    await page.getByRole('radio', { name: 'Dark' }).check();
    expect(reports).toEqual([]);
    await page.goto(`${origin}/en/not-a-page`, { waitUntil: 'networkidle' });
    // The browser itself reports the status of the page.
    expect(reports.filter((text) => !text.includes('status of 404'))).toEqual([]);
  });
}

test('the Host header selects the tenant, and an unknown host gets the default one', async ({
  request,
}) => {
  const titleFor = async (host: string) => {
    const response = await request.get('/en', { headers: { host } });
    expect(response.status(), host).toBe(200);
    return /<title>([^<]*)/.exec(await response.text())?.[1];
  };
  expect(await titleFor('sahra.gaffyard.example')).toBe(sahra.name);
  expect(await titleFor('SAHRA.gaffyard.example:8080')).toBe(sahra.name);
  expect(await titleFor('sahra.localhost:3300')).toBe(sahra.name);
  expect(await titleFor('rentals.northlight.example')).toBe(northlight.name);
  expect(await titleFor('unknown.example')).toBe(northlight.name);
});

test('an unknown page is a 404 with the look of the tenant', async ({ page }) => {
  const response = await page.goto(`${sahra.origin}/en/not-a-page`);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page).toHaveTitle(sahra.name);
  await expect(page.locator('html')).toHaveAttribute('data-astryx-theme', 'tenant-sahra');
});

test('no path past the proxy reaches the pages of a tenant', async ({ request }) => {
  // Each has the two segments of `[tenant]/[locale]`. A stored page would answer with HTML.
  for (const url of ['/api/en', '/_next/static/en']) {
    for (const method of ['GET', 'POST']) {
      const response = await request.fetch(url, { method });
      expect(response.status(), url).toBe(404);
      expect(await response.text(), url).toBe('Not found');
      expect(response.headers()['cache-control'], url).toBe('no-store');
    }
  }
});

test('an unknown locale is a 404 of the tenant', async ({ request }) => {
  const french = await request.get('/fr');
  expect(new URL(french.url()).pathname).toBe('/en/fr');
  expect(french.status()).toBe(404);
});

test('the stylesheet of a tenant can be cached forever, and an old name has its content', async ({
  page,
  request,
}) => {
  await page.goto(`${northlight.origin}/en`);
  const href = await page.locator('link[href^="/api/tenant-theme/"]').getAttribute('href');
  expect(href).toMatch(/^\/api\/tenant-theme\/northlight-[0-9a-f]{12}\.css$/);
  const current = await request.get(href ?? '');
  expect(current.status()).toBe(200);
  expect(current.headers()).toMatchObject({
    'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable',
    'content-type': 'text/css; charset=utf-8',
  });
  const old = await request.get('/api/tenant-theme/northlight-000000000000.css', {
    maxRedirects: 0,
  });
  expect(old.status()).toBe(200);
  expect(old.headers()).toMatchObject({
    'cache-control': 'no-store',
    'content-type': 'text/css; charset=utf-8',
  });
  expect(await old.text()).toBe(await current.text());

  for (const name of ['nobody-000000000000.css', 'northlight.css', 'northlight']) {
    const unknown = await request.get(`/api/tenant-theme/${name}`);
    expect(unknown.status(), name).toBe(404);
    expect(unknown.headers()['cache-control'], name).toBe('no-store');
  }
});

test('nothing is painted before the accent is there', async ({ page }) => {
  await page.route('**/api/tenant-theme/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });
  await page.goto(`${sahra.origin}/en`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const { paint, stylesheet } = await page.evaluate(async () => {
    const paints = await new Promise<PerformanceEntryList>((resolve) =>
      new PerformanceObserver((list) => resolve(list.getEntries())).observe({
        type: 'paint',
        buffered: true,
      }),
    );
    const [resource] = performance
      .getEntriesByType('resource')
      .filter((entry) => entry.name.includes('/api/tenant-theme/'));
    return {
      paint: Math.min(...paints.map(({ startTime }) => startTime)),
      stylesheet: resource ? resource.startTime + resource.duration : 0,
    };
  });
  expect(stylesheet).toBeGreaterThan(700);
  expect(paint).toBeGreaterThanOrEqual(stylesheet);
});
