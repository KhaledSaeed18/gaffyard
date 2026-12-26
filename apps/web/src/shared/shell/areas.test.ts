import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { areaOf, currentItem, navigation, otherAreas } from './areas';

const items = [{ page: '/ops' }, { page: '/ops/orders' }, { page: '/ops/orders/late' }];

describe('currentItem', () => {
  it.each([
    ['/ops', '/ops'],
    ['/ops/orders', '/ops/orders'],
    ['/ops/orders/ord_1', '/ops/orders'],
    ['/ops/orders/late/ord_1', '/ops/orders/late'],
    ['/ops/orders-archive', undefined],
    ['/ops/unknown', undefined],
  ])('for %s is %s', (page, expected) => {
    expect(currentItem(items, page)?.page).toBe(expected);
  });
});

describe.each(['storefront', 'account', 'ops', 'admin'] as const)('the area %s', (area) => {
  it('has its own pages in its navigation and others in the links to other areas', () => {
    expect(navigation[area].map(({ page }) => areaOf(page))).toEqual(
      navigation[area].map(() => area),
    );
    expect(otherAreas[area].map(({ page }) => areaOf(page))).not.toContain(area);
  });

  // Without them an error or an unknown page of the area would lose its shell.
  it('has a shell, an error page and a page for unknown paths', () => {
    const app = path.join(import.meta.dirname, '../../app/[tenant]/[locale]');
    const folder = path.join(app, area === 'storefront' ? '(storefront)' : area);
    for (const file of ['layout.tsx', 'error.tsx', 'not-found.tsx', '[...path]/page.tsx']) {
      expect(existsSync(path.join(folder, file)), file).toBe(true);
    }
  });
});

it('shows no staff area on the storefront', () => {
  const pages = [...navigation.storefront, ...otherAreas.storefront].map(({ page }) =>
    areaOf(page),
  );
  expect(pages).not.toContain('ops');
  expect(pages).not.toContain('admin');
});
