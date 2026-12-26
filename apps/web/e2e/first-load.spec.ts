import { gzipSync } from 'node:zlib';
import { expect, type Response, test } from '@playwright/test';
import { lighthouseSettings } from '../../../tooling/lib/lighthouse.ts';
import { budgets } from '../../../tooling/lib/page-budgets.ts';
import { sites } from './sites';

/** In bytes, for a small script that the HTML does not name. Today there is none. */
const tolerance = 2000;

/**
 * `check-budgets.ts` adds up the scripts that the HTML names. A component from `next/dynamic` that is
 * shown at once is not among them, although every visitor downloads it. So this counts what a browser
 * really gets, on the pages that Lighthouse measures, while nobody touches the page. And on the overview
 * of the back office, whose side bar links to pages with data: their code must not come ahead (DEC-45).
 */
for (const name of [...Object.keys(lighthouseSettings.pages), 'northlight/en/admin']) {
  test(`${name} loads no more scripts than its budget`, async ({ page }) => {
    const [slug, locale, ...area] = name.split('/');
    const site = sites.find((known) => known.tenant.slug === slug && known.locale === locale);
    const budget = budgets[['/[tenant]/[locale]', ...area].join('/')];
    if (!site || typeof budget !== 'object' || !('byLanguage' in budget)) {
      throw new Error(`${name} has no site or no budget by language`);
    }
    const limit = budget.byLanguage[site.locale]?.js ?? 0;
    const scripts = new Map<string, Response>();
    page.on('response', (response) => {
      if (response.request().resourceType() === 'script') {
        scripts.set(response.url(), response);
      }
    });
    await page.goto([site.tenant.origin, site.locale, ...area].join('/'), {
      waitUntil: 'networkidle',
    });
    // Next.js waits before it loads what has come into view.
    await page.waitForTimeout(1000);
    const sizes = await Promise.all(
      [...scripts.values()].map(async (response) => {
        return gzipSync(await response.body(), { level: 9 }).length;
      }),
    );
    const size = sizes.reduce((total, bytes) => total + bytes, 0);
    test.info().annotations.push({ type: 'scripts', description: `${size} bytes` });
    expect(size).toBeGreaterThan(200_000);
    expect(size).toBeLessThanOrEqual(limit + tolerance);
  });
}
