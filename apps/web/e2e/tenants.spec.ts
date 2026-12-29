import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';
import { areas, choose, collectProblems, northlight, sahra, signInPages, sites } from './sites';

for (const { tenant, locale, dir, title, price, exampleRate, modes } of sites) {
  const { name, origin, accent } = tenant;
  const site = `${name} in ${locale}`;
  const home = `${origin}/${locale}`;

  test(`${site} has its own name, currency, accent and page attributes`, async ({
    page,
    context,
  }) => {
    // The accent has another shade in dark mode, and the default mode of Sahra is dark.
    await choose('light', context, origin);
    await page.goto(home);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    const rate = page.getByText(exampleRate).locator('..');
    await expect(rate).toContainText(price.split(' ')[0] ?? '');
    await expect(rate).toHaveCSS('border-inline-start-color', accent);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', locale);
    await expect(html).toHaveAttribute('dir', dir);
    await expect(html).toHaveAttribute('data-astryx-theme', `tenant-${tenant.slug}-${locale}`);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${site} has no accessibility violations in ${colorScheme} mode`, async ({
      page,
      context,
    }) => {
      await choose(colorScheme, context, origin);
      const shells = areas.flatMap((area) => [`${home}/${area}`, `${home}/${area}/not-a-page`]);
      const frames = signInPages.map((path) => `${home}/${path}`);
      for (const url of [home, `${home}/not-a-page`, ...frames, ...shells]) {
        await page.goto(url);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-gy-mode', colorScheme);
        await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core') });
        const violations = await page.evaluate(async () => {
          const results = await window.axe.run();
          return results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target)}`);
        });
        expect(violations, url).toEqual([]);
      }
    });
  }

  test(`${site} breaks no rule of the Content-Security-Policy and hydrates cleanly`, async ({
    page,
  }) => {
    const reports = collectProblems(page);
    await page.goto(home, { waitUntil: 'networkidle' });
    await page.getByRole('radio', { name: modes.dark }).check();
    for (const area of [...signInPages, ...areas]) {
      await page.goto(`${home}/${area}`, { waitUntil: 'networkidle' });
      await page.getByRole('radio', { name: modes.light }).check();
    }
    expect(reports).toEqual([]);
    for (const path of ['not-a-page', ...areas.map((area) => `${area}/not-a-page`)]) {
      await page.goto(`${home}/${path}`, { waitUntil: 'networkidle' });
    }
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
    return /<title>[^<]* · ([^<]*)/.exec(await response.text())?.[1];
  };
  expect(await titleFor('sahra.gaffyard.example')).toBe(sahra.name);
  expect(await titleFor('SAHRA.gaffyard.example:8080')).toBe(sahra.name);
  expect(await titleFor('sahra.localhost:3300')).toBe(sahra.name);
  expect(await titleFor('rentals.northlight.example')).toBe(northlight.name);
  expect(await titleFor('unknown.example')).toBe(northlight.name);
});

test('no path past the proxy reaches the pages of a tenant', async ({ request }) => {
  // Each has the two segments of `[tenant]/[locale]`. A stored page would answer with HTML.
  for (const url of ['/api/en', '/_next/static/en']) {
    for (const method of ['GET', 'POST']) {
      const response = await request.fetch(url, { method });
      expect(response.status(), url).toBe(404);
      expect(await response.json(), url).toMatchObject({ code: 'route_not_found' });
      expect(response.headers()['cache-control'], url).toBe('no-store');
    }
  }
});

test('the stylesheet of a tenant can be cached forever, and an old name has its content', async ({
  page,
  request,
}) => {
  await page.goto(`${northlight.origin}/en`);
  const href = await page.locator('link[href^="/api/tenant-theme/"]').getAttribute('href');
  expect(href).toMatch(/^\/api\/tenant-theme\/northlight\.en-[0-9a-f]{12}\.css$/);
  const current = await request.get(href ?? '');
  expect(current.status()).toBe(200);
  expect(current.headers()).toMatchObject({
    'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable',
    'content-type': 'text/css; charset=utf-8',
  });
  const old = await request.get('/api/tenant-theme/northlight.en-000000000000.css', {
    maxRedirects: 0,
  });
  expect(old.status()).toBe(200);
  expect(old.headers()).toMatchObject({
    'cache-control': 'no-store',
    'content-type': 'text/css; charset=utf-8',
  });
  expect(await old.text()).toBe(await current.text());

  for (const name of [
    'nobody.en-000000000000.css',
    // Northlight has no Arabic.
    'northlight.ar-000000000000.css',
    'northlight-000000000000.css',
    'northlight.css',
    'northlight',
  ]) {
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
  await page.goto(`${sahra.origin}/ar`);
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
