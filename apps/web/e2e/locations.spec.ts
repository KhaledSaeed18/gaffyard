import { createRequire } from 'node:module';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { choose, collectProblems, expectHydrated, northlight, sahra } from './sites';

declare global {
  interface Window {
    /** Set by `blockWorker`. */
    isWorkerBlocked: () => Promise<boolean>;
  }
}

/*
 * The worked example of a feature with data (DEC-46), with the mock API in the service worker (DEC-43).
 * A browser runs service workers only on HTTPS and on localhost, so not on the hosts of `sites.ts`.
 */
const english = {
  locale: 'en',
  dir: 'ltr',
  list: 'Locations',
  add: 'Add location',
  create: 'Add location',
  name: 'Name',
  street: 'Street',
  city: 'City',
  required: 'Enter a value.',
  taken: 'This is already in use. Choose another one.',
  created: (name: string) => `${name} was added.`,
  edit: 'Edit',
  prepBays: 'Prep bays',
  save: 'Save changes',
  saved: (name: string) => `${name} was saved.`,
  actionsFor: (name: string) => `Actions for ${name}`,
  remove: 'Delete',
  confirm: 'Delete location',
  removed: (name: string) => `${name} was deleted.`,
  search: 'Search by name or city',
  notFound: 'Location not found',
} as const;
const arabic = {
  locale: 'ar',
  dir: 'rtl',
  list: 'المواقع',
  add: 'إضافة موقع',
  create: 'إضافة الموقع',
  name: 'الاسم',
  street: 'الشارع',
  city: 'المدينة',
  required: 'أدخل قيمة.',
  taken: 'هذه القيمة مستخدمة. اختر قيمة أخرى.',
  created: (name: string) => `تمت إضافة ${name}.`,
  edit: 'تعديل',
  prepBays: 'أماكن التجهيز',
  save: 'حفظ التغييرات',
  saved: (name: string) => `تم حفظ ${name}.`,
  actionsFor: (name: string) => `إجراءات ${name}`,
  remove: 'حذف',
  confirm: 'حذف الموقع',
  removed: (name: string) => `تم حذف ${name}.`,
  search: 'البحث بالاسم أو المدينة',
  notFound: 'الموقع غير موجود',
} as const;

const local = {
  northlight: { ...northlight, origin: 'http://northlight.localhost:3300' },
  sahra: { ...sahra, origin: 'http://sahra.localhost:3300' },
};
const sites = [
  { ...english, tenant: local.northlight, existing: 'Burbank Main', total: 27 },
  { ...english, tenant: local.sahra, existing: 'القوز الرئيسي', total: 26 },
  { ...arabic, tenant: local.sahra, existing: 'القوز الرئيسي', total: 26 },
] as const;

const list = `${local.northlight.origin}/en/admin/locations`;

async function violationsOf(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core') });
  return page.evaluate(async () => {
    // A message that is still fading in has too little contrast. A skeleton never stops moving.
    const ending = document
      .getAnimations()
      .filter(({ effect }) => effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY);
    await Promise.allSettled(ending.map(({ finished }) => finished));
    const results = await window.axe.run();
    return results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.target)}`);
  });
}

const rows = (page: Page) => page.getByRole('table').getByRole('link');

/** What a toast says. Astryx puts the text into a live region too. */
const toast = (page: Page) =>
  page.getByRole('region').filter({ has: page.locator('.astryx-toast') });

for (const site of sites) {
  const { tenant, locale, existing } = site;
  const name = `${tenant.name} in ${locale}`;
  const locations = `${tenant.origin}/${locale}/admin/locations`;

  test(`${name}: a location can be added, changed and deleted`, async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto(locations);
    await expect(page.locator('html')).toHaveAttribute('dir', site.dir);
    await expect(page.getByRole('heading', { level: 1, name: site.list })).toBeVisible();
    await expect(rows(page)).toHaveCount(10);

    await page.getByRole('link', { name: site.add }).click();
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText(site.add);
    await expect(heading).toBeFocused();
    const submit = page.getByRole('button', { name: site.create });
    await submit.click();
    const nameField = page.getByRole('textbox', { name: site.name });
    await expect(nameField).toBeFocused();
    await expect(nameField).toHaveAccessibleDescription(new RegExp(site.required));
    // The API refuses a name that is in use. The schema cannot know it.
    await nameField.fill(existing);
    await page.getByRole('textbox', { name: site.street }).fill('5 Market Row');
    await page.getByRole('textbox', { name: site.city }).fill('Riverside');
    await submit.click();
    await expect(nameField).toHaveAccessibleDescription(new RegExp(site.taken));
    await nameField.fill('Aardvark Yard');
    await submit.click();
    await expect(toast(page)).toContainText(site.created('Aardvark Yard'));
    await expect(heading).toHaveText('Aardvark Yard');
    await expect(page).toHaveURL(/\/admin\/locations\/loc_\w+$/);

    await page.getByRole('link', { name: site.edit }).click();
    await page.getByRole('spinbutton', { name: site.prepBays }).fill('9');
    await page.getByRole('button', { name: site.save }).click();
    await expect(toast(page)).toContainText(site.saved('Aardvark Yard'));
    await expect(heading).toHaveText('Aardvark Yard');
    await expect(page.getByText('9', { exact: true })).toBeVisible();

    await page.goto(locations);
    await page.getByRole('searchbox', { name: site.search }).fill('aardvark');
    await expect(rows(page)).toHaveText(['Aardvark Yard']);
    await page.getByRole('button', { name: site.actionsFor('Aardvark Yard') }).click();
    await page.getByRole('menuitem', { name: site.remove }).click();
    await page.getByRole('button', { name: site.confirm }).click();
    await expect(toast(page)).toContainText(site.removed('Aardvark Yard'));
    await expect(rows(page)).toHaveCount(0);
    // The browser itself reports the answer to the name that was in use.
    expect(problems).toEqual([expect.stringContaining('status of 409')]);
  });

  for (const mode of ['light', 'dark'] as const) {
    test(`${name}: no accessibility violations in ${mode} mode`, async ({ page, context }) => {
      await choose(mode, context, tenant.origin);
      await page.goto(locations);
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
      await expect(rows(page)).toHaveCount(10);
      expect(await violationsOf(page), 'list').toEqual([]);
      const href = await rows(page).first().getAttribute('href');
      await page.goto(`${tenant.origin}${href}`);
      await expect(page.getByRole('link', { name: site.edit })).toBeVisible();
      expect(await violationsOf(page), 'detail').toEqual([]);
      await page.goto(`${locations}/new`);
      await page.getByRole('button', { name: site.create }).click();
      await expect(page.getByRole('textbox', { name: site.name })).toBeFocused();
      expect(await violationsOf(page), 'form with errors').toEqual([]);
      await page.goto(`${locations}/loc_unknown`);
      await expect(page.getByRole('heading', { level: 1, name: site.notFound })).toBeVisible();
      expect(await violationsOf(page), 'not found').toEqual([]);
    });
  }

  test(`${name}: the pages fit on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const isTooWide = () =>
      page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await page.goto(locations);
    await expect(rows(page)).toHaveCount(10);
    expect(await isTooWide()).toBe(false);
    await page.goto(`${locations}/new`);
    await expect(page.getByRole('textbox', { name: site.name })).toBeVisible();
    expect(await isTooWide()).toBe(false);
  });
}

test('the keyboard is enough to delete a location, and the focus is not lost', async ({ page }) => {
  await page.goto(list);
  const actions = page.getByRole('button', { name: 'Actions for Burbank Main' });
  await actions.focus();
  const dialog = page.getByRole('alertdialog');
  const ask = async () => {
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
  };
  await ask();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(actions).toBeFocused();

  await ask();
  await expect(dialog.getByRole('button', { name: 'Keep location' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Delete location' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(toast(page)).toContainText('Burbank Main was deleted.');
  await expect(actions).toHaveCount(0);
  // The menu is gone. The list starts at its heading.
  await expect(page.getByRole('heading', { level: 1, name: 'Locations' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Reset demo data' })).toBeFocused();
});

test('the address holds the view of the list, and Back brings the last one', async ({ page }) => {
  await page.goto(`${list}?sort=-name&openOn=sunday`);
  await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  const names = await rows(page).allTextContents();
  expect(names).toEqual(names.toSorted().toReversed());
  await page.goto(list);
  await expect(rows(page).first()).toHaveText('Anaheim');
  await page.getByRole('button', { name: /next/i }).click();
  await expect(page).toHaveURL(/trail=/);
  await expect(rows(page).first()).not.toHaveText('Anaheim');
  await page.goBack();
  await expect(rows(page).first()).toHaveText('Anaheim');
  await expect(page).toHaveURL(list);
});

test('a cursor is never sent with the search of another list', async ({ page }) => {
  const refused: string[] = [];
  page.on('response', (response) => {
    if (response.status() === 400) {
      refused.push(response.url());
    }
  });
  await page.goto(`${list}?search=nowhere`);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(rows(page).first()).toHaveText('Anaheim');
  await page.getByRole('button', { name: /next/i }).click();
  await expect(rows(page).first()).not.toHaveText('Anaheim');
  const second = await rows(page).allTextContents();
  // Over two steps the search and the cursor change at once, but the search follows with a delay.
  await page.evaluate(() => history.go(-2));
  await expect(page.getByRole('heading', { name: 'No locations match' })).toBeVisible();
  await page.evaluate(() => history.go(2));
  await expect(rows(page)).toHaveText(second);
  expect(refused).toEqual([]);
});

test('the longest address of the list is not too long for the server', async ({ request }) => {
  // Ten cursors, each for a name of 80 Arabic letters in a list with a search of the same length.
  const trail = Array.from({ length: 10 }, () => 'x'.repeat(520)).join(',');
  const url = `/en/admin/locations?trail=${trail}`;
  const response = await request.get(url, {
    headers: { referer: `http://localhost:3300${url}`, cookie: `gy-junk=${'x'.repeat(2000)}` },
  });
  expect(response.status()).toBe(200);
});

test('two tabs have the same data, also when they write at the same time', async ({ context }) => {
  const [one, two] = [await context.newPage(), await context.newPage()];
  for (const tab of [one, two]) {
    await tab.goto(list);
    await expect(tab.getByRole('navigation').getByText(/ of 27$/)).toBeVisible();
  }
  const add = async (tab: Page, name: string) => {
    await tab.getByRole('link', { name: 'Add location' }).click();
    await tab.getByRole('textbox', { name: 'Name' }).fill(name);
    await tab.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await tab.getByRole('textbox', { name: 'City' }).fill('Riverside');
    await tab.getByRole('button', { name: 'Add location' }).click();
  };
  await Promise.all([add(one, 'Aardvark One'), add(two, 'Aardvark Two')]);
  await expect(one.getByRole('heading', { level: 1, name: 'Aardvark One' })).toBeVisible();
  await expect(two.getByRole('heading', { level: 1, name: 'Aardvark Two' })).toBeVisible();

  await one.goto(`${list}?search=aardvark`);
  await expect(rows(one)).toHaveText(['Aardvark One', 'Aardvark Two']);
  // The page of the second tab is older than this deletion.
  await one.getByRole('button', { name: 'Actions for Aardvark Two' }).click();
  await one.getByRole('menuitem', { name: 'Delete' }).click();
  await one.getByRole('button', { name: 'Delete location' }).click();
  await expect(toast(one)).toContainText('Aardvark Two was deleted.');
  await two.getByRole('button', { name: 'Delete' }).click();
  await two.getByRole('button', { name: 'Delete location' }).click();
  await expect(toast(two)).toContainText('This location does not exist.');
  await expect(two.getByRole('heading', { name: 'Location not found' })).toBeVisible();

  // One tab more or less changes nothing for the others.
  await one.close();
  await two.goto(`${list}?search=aardvark`);
  await expect(rows(two)).toHaveText(['Aardvark One']);
});

test('the tenants do not share data', async ({ page }) => {
  await page.goto(list);
  await expect(page.getByRole('navigation').getByText(/ of 27$/)).toBeVisible();
  await page.goto(`${local.sahra.origin}/en/admin/locations`);
  await expect(page.getByRole('navigation').getByText(/ of 26$/)).toBeVisible();
  const databases = await page.evaluate(async () =>
    (await indexedDB.databases()).map(({ name }) => name),
  );
  expect(databases).toEqual(['gy-mock-sahra']);
});

test('a location of one tenant is unknown to the other', async ({ page }) => {
  await page.goto(list);
  const href = await rows(page).first().getAttribute('href');
  const id = href?.split('/').at(-1);
  await page.goto(`${local.sahra.origin}/en/admin/locations/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Location not found' })).toBeVisible();
  const answers = await page.evaluate(async (path) => {
    const { items } = await (await fetch('/api/v1/locations?limit=1')).json();
    const body = JSON.stringify({ ...items[0], version: 1 });
    const headers = { 'Content-Type': 'application/json' };
    const responses = [
      await fetch(path),
      await fetch(path, { method: 'PUT', headers, body }),
      await fetch(`${path}?version=1`, { method: 'DELETE' }),
    ];
    return Promise.all(responses.map(async (response) => (await response.json()).code));
  }, `/api/v1/locations/${id}`);
  expect(answers).toEqual(['location_not_found', 'location_not_found', 'location_not_found']);
});

test('Reset demo data brings the start back', async ({ page }) => {
  await page.goto(list);
  await page.getByRole('button', { name: 'Actions for Anaheim' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete location' }).click();
  await expect(page.getByRole('navigation').getByText(/ of 26$/)).toBeVisible();
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reset demo data' }).click();
  await expect(page.getByRole('navigation').getByText(/ of 27$/)).toBeVisible();
  await expect(rows(page).first()).toHaveText('Anaheim');
});

test.describe('without the service worker', () => {
  /** Fails the registration, as a browser does that blocks workers, until the returned function runs. */
  async function blockWorker(context: BrowserContext) {
    let isBlocked = true;
    await context.exposeFunction('isWorkerBlocked', () => isBlocked);
    await context.addInitScript(() => {
      const { register } = ServiceWorkerContainer.prototype;
      ServiceWorkerContainer.prototype.register = async function (...options) {
        if (await window.isWorkerBlocked()) {
          throw new DOMException('Blocked', 'SecurityError');
        }
        return register.apply(this, options);
      };
    });
    return () => {
      isBlocked = false;
    };
  }

  test('the page says so, asks no other host, and starts on a retry', async ({ page, context }) => {
    const unblock = await blockWorker(context);
    const requests: string[] = [];
    context.on('request', (request) => requests.push(new URL(request.url()).pathname));
    await page.goto(list);
    const failure = page.getByRole('heading', { level: 1, name: 'The demo data did not load' });
    await expect(failure).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(failure).toBeVisible();
    expect(await violationsOf(page)).toEqual([]);
    expect(requests.filter((path) => path.startsWith('/api/v1'))).toEqual([]);
    unblock();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('navigation').getByText(/ of 27$/)).toBeVisible();
  });

  test('a host without HTTPS shows the same state', async ({ page }) => {
    await page.goto(`${northlight.origin}/en/admin/locations`);
    await expect(
      page.getByRole('heading', { level: 1, name: 'The demo data did not load' }),
    ).toBeVisible();
  });

  test('the server answers no request of the API in this build', async ({ request }) => {
    for (const method of ['GET', 'POST', 'DELETE']) {
      const response = await request.fetch('/api/v1/locations', { method });
      expect(response.status()).toBe(404);
      expect(response.headers()['cache-control']).toBe('no-store');
      expect(await response.json()).toMatchObject({ code: 'route_not_found' });
    }
  });
});

test('the worker script is served as it is, for every host', async ({ request }) => {
  for (const host of ['northlight.localhost', 'sahra.localhost']) {
    const response = await request.get('/mockServiceWorker.js', { headers: { host } });
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('javascript');
    expect(await response.text()).toContain('Mock Service Worker');
  }
});

test('the list hydrates and the server sends its loading state', async ({ page, request }) => {
  const html = await (await request.get('/en/admin/locations')).text();
  expect(html).toContain('Loading locations');
  expect(html).toContain('noindex');
  await page.goto(list);
  await expectHydrated(page);
});
