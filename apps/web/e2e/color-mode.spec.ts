import { expect, type Page, test } from '@playwright/test';

/** Each with the page background of its theme. */
const northlight = {
  name: 'Northlight',
  defaultMode: 'system',
  origin: 'http://northlight.gaffyard.example:3300',
  background: { light: 'rgb(241, 241, 241)', dark: 'rgb(27, 27, 27)' },
};
/** Its default mode is dark, whatever the system says. */
const sahra = {
  name: 'Sahra',
  defaultMode: 'dark',
  origin: 'http://sahra.gaffyard.example:3300',
  background: { light: 'rgb(240, 240, 247)', dark: 'rgb(16, 16, 24)' },
};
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
  }, `${modeSwitch}, ${announcer}, script`);
}
const recordedFrames = (page: Page) =>
  page.evaluate(() => ('frames' in window && Array.isArray(window.frames) ? window.frames : []));

const hydrated = (page: Page) =>
  page.waitForFunction(() =>
    Object.keys(document.querySelector('h1') ?? {}).some((key) => key.startsWith('__react')),
  );

const combinations = [
  { tenant: northlight, stored: undefined, system: 'light', shown: 'light' },
  { tenant: northlight, stored: undefined, system: 'dark', shown: 'dark' },
  { tenant: northlight, stored: 'dark', system: 'light', shown: 'dark' },
  { tenant: northlight, stored: 'light', system: 'dark', shown: 'light' },
  { tenant: northlight, stored: 'dark', system: 'dark', shown: 'dark' },
  { tenant: northlight, stored: 'light', system: 'light', shown: 'light' },
  { tenant: sahra, stored: undefined, system: 'light', shown: 'dark' },
  { tenant: sahra, stored: undefined, system: 'dark', shown: 'dark' },
  { tenant: sahra, stored: 'system', system: 'light', shown: 'light' },
  { tenant: sahra, stored: 'system', system: 'dark', shown: 'dark' },
  { tenant: sahra, stored: 'light', system: 'dark', shown: 'light' },
] as const;

for (const { tenant, stored, system, shown } of combinations) {
  test(`${tenant.name} shows ${shown} from the first frame: stored ${stored ?? 'nothing'}, system ${system}`, async ({
    page,
    context,
  }) => {
    if (stored) {
      await context.addCookies([{ name: 'gy-mode', value: stored, url: tenant.origin }]);
    }
    await page.emulateMedia({ colorScheme: system });
    const devtools = await context.newCDPSession(page);
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    const problems: string[] = [];
    page.on('console', (message) => problems.push(message.text()));
    page.on('pageerror', (error) => problems.push(String(error)));
    // Holds back every script, so the page is what the static HTML and its inline script make of it.
    const { promise: scriptsAllowed, resolve: allowScripts } = Promise.withResolvers<void>();
    await page.route('**/*.js*', async (route) => {
      await scriptsAllowed;
      await route.continue();
    });
    await recordFrames(page);

    await page.goto(`${tenant.origin}/en`, { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('background-color', tenant.background[shown]);
    const mask = [page.locator(modeSwitch)];
    const before = await page.screenshot({ mask });
    expect(await recordedFrames(page)).toHaveLength(1);
    expect(
      await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')),
    ).toHaveLength(1);

    allowScripts();
    await hydrated(page);
    await expect(page.getByRole('radio', { name: stored ?? tenant.defaultMode })).toBeChecked();
    await page.waitForLoadState('networkidle');
    expect(await recordedFrames(page)).toHaveLength(1);
    expect((await page.screenshot({ mask })).equals(before)).toBe(true);
    expect(problems).toEqual([]);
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
