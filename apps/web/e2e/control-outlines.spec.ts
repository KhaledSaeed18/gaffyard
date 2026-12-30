import { expect, type Locator, type Page, test } from '@playwright/test';
import { outlineOf } from './control-outlines';
import { choose, expectHydrated, northlight, sahra } from './sites';

/** WCAG 1.4.11, for the visual information that is needed to recognise a control. */
const required = 3;

/**
 * Every kind of control that the app has, on every kind of surface: the page, a card and the side bar.
 *
 * Not yet covered: a control that is chosen or has the focus. It shows the accent of the tenant, and that of
 * Sahra has only 2.79:1 on a card in dark. Doc 06 has it among the open points, and its fix adds them here.
 */
const places: readonly { path: string; controls: (page: Page) => Record<string, Locator> }[] = [
  {
    path: '/sign-in',
    controls: (page) => ({
      'radio button in a card': page
        .getByRole('main')
        .getByRole('radio', { checked: false })
        .first(),
    }),
  },
  {
    path: '/admin/locations',
    controls: (page) => ({
      'radio button in the side bar': page.getByRole('radio', { checked: false }).first(),
      'text field on the page': page.getByRole('searchbox'),
      'select on the page': page.getByRole('combobox'),
    }),
  },
  {
    path: '/admin/locations/new',
    controls: (page) => ({
      'text field in a card': page.getByRole('main').getByRole('textbox').first(),
      'number field in a card': page.getByRole('main').getByRole('spinbutton').first(),
      'checkbox in a card': page
        .getByRole('main')
        .getByRole('checkbox', { checked: false })
        .first(),
    }),
  },
];

for (const { slug, name } of [northlight, sahra]) {
  for (const mode of ['light', 'dark'] as const) {
    test(`${name} in ${mode}: the outline of every control can be seen`, async ({
      page,
      context,
    }) => {
      // The demo data comes from a service worker, which a browser runs over HTTP on localhost only.
      const origin = `http://${slug}.localhost:3300`;
      await choose(mode, context, origin);
      for (const { path, controls } of places) {
        await page.goto(`${origin}/en${path}`);
        await expectHydrated(page);
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        for (const [control, locator] of Object.entries(controls(page))) {
          const atRest = await outlineOf(locator);
          // The input of a radio button lies under its drawing.
          await locator.hover({ force: true });
          const underPointer = await outlineOf(locator);
          for (const [state, { onSurface, onFill }] of Object.entries({ atRest, underPointer })) {
            const what = `${control}, ${state}`;
            expect.soft(onSurface, `${what}, on its surface`).toBeGreaterThanOrEqual(required);
            expect.soft(onFill, `${what}, on its own fill`).toBeGreaterThanOrEqual(required);
          }
        }
      }
    });
  }
}
