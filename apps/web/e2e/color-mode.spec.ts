import { expect, type Page, test } from '@playwright/test';
import { choose, collectProblems, expectHydrated, northlight, sahra, sites } from './sites';

const { origin, background } = northlight;
/** What the mode switch selects changes when React starts, so it is left out of comparisons. */
const modeSwitch = '[role="radiogroup"]';
/** Added by Next.js when React starts, for screen readers only. */
const announcer = 'next-route-announcer';

/**
 * Before each frame, records the colours of every element and the attributes of `<html>`, if they are
 * not those of the frame before. A frame that only has more elements at the end replaces the one
 * before: the browser was still reading the HTML.
 */
async function recordFrames(page: Page) {
  await page.addInitScript((ignored) => {
    const frames: string[] = [];
    Object.assign(window, { frames });
    const record = () => {
      if (document.querySelector('h1')) {
        const colors = [...document.querySelectorAll('html, body, body *')]
          .filter((element) => !element.closest(ignored))
          .map((element) => {
            const style = getComputedStyle(element);
            return [
              element.tagName,
              style.color,
              style.backgroundColor,
              style.borderInlineStartColor,
              style.colorScheme,
            ].join(' ');
          });
        const attributes = [...document.documentElement.attributes]
          .map(({ name, value }) => `${name}=${value}`)
          .toSorted();
        const frame = [...attributes, ...colors].join('\n');
        if (frame.startsWith(frames.at(-1) ?? '')) {
          frames.pop();
        }
        frames.push(frame);
      }
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
    // A `template` is never painted. React leaves one where the browser has to add the query.
  }, `${modeSwitch}, ${announcer}, script, template`);
}
/**
 * Holds back every script, so the page is what the static HTML and its inline script make of it. Then
 * they arrive one after another, as on a slow network: React starts while some are still missing.
 */
async function holdBackScripts(page: Page) {
  const { promise: scriptsAllowed, resolve: allowScripts } = Promise.withResolvers<void>();
  let count = 0;
  await page.route('**/*.js*', async (route) => {
    count += 1;
    const position = count;
    await scriptsAllowed;
    await new Promise((resolve) => setTimeout(resolve, position * 60));
    await route.continue();
  });
  return allowScripts;
}

const recordedFrames = (page: Page) =>
  page.evaluate(() => ('frames' in window && Array.isArray(window.frames) ? window.frames : []));

const combinations = [
  { tenant: northlight, locale: 'en', stored: undefined, system: 'light', shown: 'light' },
  { tenant: northlight, locale: 'en', stored: undefined, system: 'dark', shown: 'dark' },
  { tenant: northlight, locale: 'en', stored: 'dark', system: 'light', shown: 'dark' },
  { tenant: northlight, locale: 'en', stored: 'light', system: 'dark', shown: 'light' },
  { tenant: northlight, locale: 'en', stored: 'dark', system: 'dark', shown: 'dark' },
  { tenant: northlight, locale: 'en', stored: 'light', system: 'light', shown: 'light' },
  { tenant: sahra, locale: 'en', stored: undefined, system: 'light', shown: 'dark' },
  { tenant: sahra, locale: 'en', stored: undefined, system: 'dark', shown: 'dark' },
  { tenant: sahra, locale: 'en', stored: 'system', system: 'light', shown: 'light' },
  { tenant: sahra, locale: 'en', stored: 'system', system: 'dark', shown: 'dark' },
  { tenant: sahra, locale: 'en', stored: 'light', system: 'dark', shown: 'light' },
  { tenant: sahra, locale: 'ar', stored: undefined, system: 'light', shown: 'dark' },
  { tenant: sahra, locale: 'ar', stored: undefined, system: 'dark', shown: 'dark' },
  { tenant: sahra, locale: 'ar', stored: 'system', system: 'light', shown: 'light' },
  { tenant: sahra, locale: 'ar', stored: 'system', system: 'dark', shown: 'dark' },
  { tenant: sahra, locale: 'ar', stored: 'light', system: 'dark', shown: 'light' },
  // The shells with a side bar, where the mode switch is in the bar.
  {
    tenant: northlight,
    locale: 'en',
    path: '/ops',
    stored: 'dark',
    system: 'light',
    shown: 'dark',
  },
  { tenant: sahra, locale: 'en', path: '/admin', stored: 'light', system: 'dark', shown: 'light' },
  {
    tenant: sahra,
    locale: 'ar',
    path: '/account',
    stored: undefined,
    system: 'light',
    shown: 'dark',
  },
] as const;

for (const { tenant, locale, path, stored, system, shown } of combinations.map((combination) => ({
  path: '',
  ...combination,
}))) {
  const { modes } = sites.find((site) => site.locale === locale) ?? sites[0];
  test(`${tenant.name} in ${locale}${path} shows ${shown} from the first frame: stored ${stored ?? 'nothing'}, system ${system}`, async ({
    page,
    context,
  }) => {
    if (stored) {
      await choose(stored, context, tenant.origin);
    }
    await page.emulateMedia({ colorScheme: system });
    const devtools = await context.newCDPSession(page);
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    const problems = collectProblems(page);
    const allowScripts = await holdBackScripts(page);
    await recordFrames(page);

    await page.goto(`${tenant.origin}/${locale}${path}`, { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('background-color', tenant.background[shown]);
    // A font that arrives between the two pictures is a change of the text, not of the colours.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const mask = [page.locator(modeSwitch)];
    const before = await page.screenshot({ mask });
    expect(await recordedFrames(page)).toHaveLength(1);
    expect(
      await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')),
    ).toHaveLength(1);

    allowScripts();
    await expectHydrated(page);
    await expect(
      page.getByRole('radio', { name: modes[stored ?? tenant.defaultMode] }),
    ).toBeChecked();
    await page.waitForLoadState('networkidle');
    expect(await recordedFrames(page)).toHaveLength(1);
    expect((await page.screenshot({ mask })).equals(before)).toBe(true);
    expect(problems).toEqual([]);
  });
}

for (const { tenant, locale, path, stored } of [
  { tenant: northlight, locale: 'en', path: '', stored: 'dark' },
  { tenant: sahra, locale: 'en', path: '', stored: undefined },
  { tenant: sahra, locale: 'ar', path: '/account', stored: 'light' },
] as const) {
  test(`${tenant.name} in ${locale}${path} keeps the elements and the focus when React starts`, async ({
    page,
    context,
  }) => {
    if (stored) {
      await choose(stored, context, tenant.origin);
    }
    const allowScripts = await holdBackScripts(page);
    await page.goto(`${tenant.origin}/${locale}${path}`, { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const link = page.getByRole('navigation').getByRole('link').first();
    await link.focus();
    const before = await page.evaluateHandle(() => ({
      heading: document.querySelector('h1'),
      focused: document.activeElement,
    }));

    allowScripts();
    await expectHydrated(page);
    await page.waitForLoadState('networkidle');
    await expect(link).toBeFocused();
    expect(
      await before.evaluate(({ heading, focused }) => ({
        heading: heading === document.querySelector('h1'),
        focused: focused === document.activeElement,
      })),
    ).toEqual({ heading: true, focused: true });
  });
}

/**
 * Serves the page as in a sandboxed frame, where every access to a cookie throws. All of its files come
 * from here, because Chromium lets such a page load nothing from the address of this computer.
 */
async function refuseCookies(page: Page) {
  await page.route('**/*', async (route, request) => {
    // Node.js makes this request, and only the browser knows the hosts of the tenants.
    const { host, pathname, search } = new URL(request.url());
    const response = await route.fetch({
      url: `http://localhost:3300${pathname}${search}`,
      headers: { ...request.headers(), host },
    });
    const sandbox = { 'content-security-policy': 'sandbox allow-scripts' };
    const isPage = request.resourceType() === 'document';
    await route.fulfill({
      response,
      headers: { ...response.headers(), ...(isPage && sandbox) },
    });
  });
}

for (const { tenant, locale, path, heading, shown, other } of [
  {
    tenant: northlight,
    locale: 'en',
    path: '',
    heading: northlight.name,
    shown: 'light',
    other: 'dark',
  },
  { tenant: sahra, locale: 'ar', path: '', heading: sahra.name, shown: 'dark', other: 'light' },
  {
    tenant: northlight,
    locale: 'en',
    path: '/ops',
    heading: 'Operations',
    shown: 'light',
    other: 'dark',
  },
] as const) {
  test(`${tenant.name} in ${locale}${path} works where the browser refuses cookies`, async ({
    page,
  }) => {
    const { modes } = sites.find((site) => site.locale === locale) ?? sites[0];
    const errors: unknown[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.emulateMedia({ colorScheme: 'light' });
    await refuseCookies(page);
    const expectDefaultMode = async () => {
      await expectHydrated(page);
      await expect(page.locator('h1:visible')).toHaveText(heading);
      await expect(page.getByRole('main')).toBeVisible();
      await expect(page.locator('body')).toHaveCSS('background-color', tenant.background[shown]);
      await expect(page.getByRole('radio', { name: modes[tenant.defaultMode] })).toBeChecked();
    };
    await page.goto(`${tenant.origin}/${locale}${path}`);
    await expect(page.evaluate(() => document.cookie)).rejects.toThrow('sandboxed');
    await expectDefaultMode();

    await page.getByRole('radio', { name: modes[other] }).check();
    await expect(page.locator('body')).toHaveCSS('background-color', tenant.background[other]);
    await expect(page.locator('h1:visible')).toHaveText(heading);
    // The choice lasts until the page is loaded again.
    await page.reload();
    await expectDefaultMode();
    expect(errors).toEqual([]);
    // Next.js may still be loading a page ahead.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
}

test('the choice survives a reload, and "System" follows the system again', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(`${origin}/en`);
  const body = page.locator('body');
  await expect(body).toHaveCSS('background-color', background.light);

  await page.getByRole('radio', { name: 'Dark' }).check();
  await expect(body).toHaveCSS('background-color', background.dark);
  await page.reload();
  await expect(body).toHaveCSS('background-color', background.dark);
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();

  await page.getByRole('radio', { name: 'System' }).check();
  await expect(body).toHaveCSS('background-color', background.light);
  await page.reload();
  await expect(body).toHaveCSS('background-color', background.light);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(body).toHaveCSS('background-color', background.dark);
});
