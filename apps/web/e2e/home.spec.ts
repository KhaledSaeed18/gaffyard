import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Gaffyard' })).toBeVisible();
});

/*
 * StyleX CSS that is not collected goes missing without an error: the class names are there, the
 * rules are not. One style of the app and one of packages/ui guard the two source folders.
 */
test('StyleX styles of the app reach the production build', async ({ page }) => {
  const rate = page.getByText('Example day rate').locator('..');
  await expect(rate).toHaveCSS('border-inline-start-style', 'solid');
  await expect(rate).toHaveCSS('border-inline-start-width', '1px');
  await expect(rate).toHaveCSS('padding-inline-start', '16px');
});

test('StyleX styles of packages/ui reach the production build', async ({ page }) => {
  const amount = page.getByText('$485.00');
  await expect(amount).toHaveCSS('unicode-bidi', 'isolate');
  await expect(amount).toHaveCSS('white-space', 'nowrap');
});

test('has no accessibility violations', async ({ page }) => {
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core') });
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run();
    return results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target)}`);
  });
  expect(violations).toEqual([]);
});
