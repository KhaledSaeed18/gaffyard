import { expect, test } from '@playwright/test';
import { northlight } from './sites';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: northlight.name })).toBeVisible();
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
  const amount = page.getByText('$485.00', { exact: true }).first();
  await expect(amount).toHaveCSS('unicode-bidi', 'plaintext');
  await expect(amount).toHaveCSS('white-space', 'nowrap');
});

/*
 * Astryx's classes have StyleX's default prefix, so the project's need their own; and the project's
 * styles win over Astryx's only while they are in a later layer (DEC-19).
 */
test('StyleX rules have the prefix gy and the last cascade layer', async ({ page }) => {
  const { layers, selectors } = await page.evaluate(() => {
    const order = new Set<string>();
    const projectSelectors: string[] = [];
    const visit = (rules: CSSRuleList, layer: string) => {
      for (const rule of rules) {
        if (rule instanceof CSSLayerStatementRule) {
          for (const name of layer ? [] : rule.nameList) {
            order.add(name.replace(/\..*/, ''));
          }
        } else if (rule instanceof CSSLayerBlockRule) {
          const name = layer || rule.name.replace(/\..*/, '');
          order.add(name);
          visit(rule.cssRules, name);
        } else if (rule instanceof CSSStyleRule && !/^(?:reset|astryx-)/.test(layer)) {
          projectSelectors.push(`${layer || 'no layer'} ${rule.selectorText}`);
        } else if (rule instanceof CSSGroupingRule) {
          visit(rule.cssRules, layer);
        }
      }
    };
    for (const sheet of document.styleSheets) {
      visit(sheet.cssRules, '');
    }
    return { layers: [...order], selectors: projectSelectors };
  });
  expect(layers).toEqual(['reset', 'astryx-base', 'astryx-theme', 'app']);
  expect(selectors.length).toBeGreaterThan(0);
  expect(selectors.filter((selector) => !/^app \.gy\w+/.test(selector))).toEqual([]);
});

test('every response carries the security headers', async ({ page, request }) => {
  const csp =
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
  const script = await page.locator('script[src]').first().getAttribute('src');
  const stylesheet = await page.locator('link[href^="/api/tenant-theme/"]').getAttribute('href');
  for (const url of ['/en', '/', '/en/not-a-page', '/api/en', stylesheet ?? '', script ?? '']) {
    const response = await request.get(url, { maxRedirects: 0 });
    const headers = response.headers();
    expect(headers, url).toMatchObject({
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-frame-options': 'DENY',
      'permissions-policy': 'camera=(self), microphone=(), geolocation=()',
      'content-security-policy-report-only': csp,
    });
    expect(headers, url).not.toHaveProperty('x-powered-by');
  }
});
