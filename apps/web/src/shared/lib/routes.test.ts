import { globSync } from 'node:fs';
import path from 'node:path';
import { locationIdSchema } from '@gaffyard/contracts/location';
import { describe, expect, it } from 'vitest';
import { navigation, otherAreas } from '@/shared/shell/areas';
import { addressIn, localePath, pagePathOf, routes } from './routes';

it('puts the locale in front of the page, without a slash at the end', () => {
  expect(localePath('en', routes.home)).toBe('/en');
  expect(localePath('ar', routes.home)).toBe('/ar');
  expect(localePath('ar', routes.ops)).toBe('/ar/ops');
});

it('keeps the query in the address of another language', () => {
  expect(addressIn('ar', '/', '')).toBe('/ar');
  expect(addressIn('ar', '/ops/x', 'a=1&b=2')).toBe('/ar/ops/x?a=1&b=2');
});

describe('pagePathOf', () => {
  it.each([
    // While Next.js prerenders, and then in the browser.
    ['/sahra/en', '/'],
    ['/en', '/'],
    ['/sahra/en/ops', '/ops'],
    ['/en/ops', '/ops'],
    // A segment that looks like a locale belongs to the page.
    ['/sahra/en/en/ops', '/en/ops'],
    ['/en/en/ops', '/en/ops'],
    ['/english', '/english'],
  ])('finds the page in %s', (pathname, page) => {
    expect(pagePathOf(pathname, 'sahra', 'en')).toBe(page);
  });

  it('takes a language that the tenant does not offer as part of an unknown page', () => {
    expect(pagePathOf('/northlight/en/ar/orders', 'northlight', 'en')).toBe('/ar/orders');
    expect(pagePathOf('/ar/orders', 'northlight', 'en')).toBe('/ar/orders');
  });
});

const app = path.join(import.meta.dirname, '../../app/[tenant]/[locale]');
/** The pages in the folders of `app`, with `[]` for a parameter. */
const pages = globSync('**/page.tsx', { cwd: app })
  .map((file) => path.dirname(file).split(path.sep))
  // A folder in parentheses is not part of the address, and a catch-all is a 404.
  .map((folders) => folders.filter((folder) => !/^(?:\(.*\)|\.)$/.test(folder)))
  .filter((folders) => folders.at(-1) !== '[...path]')
  .map((folders) => `/${folders.join('/')}`.replace(/\[[^\]]+\]/g, '[]'));

it('has a page for every route, and a route for every page', () => {
  const id = locationIdSchema.parse('loc_example');
  const known = Object.values(routes).map((entry) =>
    typeof entry === 'string' ? entry : entry(id).replace(id, '[]'),
  );
  expect(pages.toSorted()).toEqual(known.toSorted());
});

it('has a page for every item of the navigation', () => {
  const items = [navigation, otherAreas].flatMap((areas) => Object.values(areas).flat());
  expect(items.length).toBeGreaterThan(0);
  expect(items.filter(({ page }) => !pages.includes(page))).toEqual([]);
});
