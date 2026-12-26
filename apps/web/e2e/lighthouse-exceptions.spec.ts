import { expect, type Page, test } from '@playwright/test';
import { lighthouseSettings } from '../../../tooling/lib/lighthouse.ts';
import { lighthouseExceptions } from '../../../tooling/lib/lighthouse-exceptions.ts';
import { sites } from './sites';

/** Any location. The server does not know the records, so it sends the same page for each. */
const anyId = 'loc_01jh83gq40northlight000h';

const urlOf = (page: string) => {
  const [slug, ...rest] = page.replace('*', anyId).split('/');
  const site = sites.find(({ tenant }) => tenant.slug === slug);
  return [site?.tenant.origin, ...rest].join('/');
};
/** What the server sends, before any script has run. */
async function htmlOf(page: Page, name: string): Promise<string> {
  const response = await page.goto(urlOf(name), { waitUntil: 'commit' });
  return response?.text() ?? '';
}

const listPage = 'northlight/en/admin/locations';

/**
 * The largest thing on these pages is their title, and the server does not send it, so they cannot meet
 * the limits. With the title in the HTML of the server, that reason is gone.
 */
for (const { page: name } of lighthouseExceptions) {
  test(`${name} still needs its exception from the Lighthouse gate`, async ({ page }) => {
    const html = await htmlOf(page, name);
    expect(html).toContain('role="main"');
    expect(
      html.includes('<h1'),
      'The server sends the title now. Take the exception away and put the page into the gate (DEC-56).',
    ).toBe(false);
  });
}

test('a page in the gate has its title in the HTML of the server', async ({ page }) => {
  expect(Object.keys(lighthouseSettings.pages)).toContain(listPage);
  expect(await htmlOf(page, listPage)).toContain('<h1');
});
