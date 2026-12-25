import { expect, type Page, test } from '@playwright/test';

const origin = 'http://northlight.gaffyard.example:3300';
/** The page background of the brand theme. */
const background = { light: 'rgb(241, 241, 241)', dark: 'rgb(27, 27, 27)' };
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
  { stored: undefined, system: 'light', shown: 'light' },
  { stored: undefined, system: 'dark', shown: 'dark' },
  { stored: 'dark', system: 'light', shown: 'dark' },
  { stored: 'light', system: 'dark', shown: 'light' },
  { stored: 'dark', system: 'dark', shown: 'dark' },
  { stored: 'light', system: 'light', shown: 'light' },
] as const;

for (const { stored, system, shown } of combinations) {
  test(`shows ${shown} from the first frame: stored ${stored ?? 'nothing'}, system ${system}`, async ({
    page,
    context,
  }) => {
    if (stored) {
      await context.addCookies([{ name: 'gy-mode', value: stored, url: origin }]);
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

    await page.goto(`${origin}/en`, { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('background-color', background[shown]);
    const mask = [page.locator(modeSwitch)];
    const before = await page.screenshot({ mask });
    expect(await recordedFrames(page)).toHaveLength(1);
    expect(
      await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')),
    ).toHaveLength(1);

    allowScripts();
    await hydrated(page);
    await expect(page.getByRole('radio', { name: stored ?? 'system' })).toBeChecked();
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
