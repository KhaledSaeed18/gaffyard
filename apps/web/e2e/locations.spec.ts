import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { type BrowserContext, expect, type Page, type Route, test } from '@playwright/test';
import {
  choose,
  collectProblems,
  expectHydrated,
  holdBackScripts,
  northlight,
  refuseStorage,
  sahra,
} from './sites';

declare global {
  interface Window {
    /** Set by `blockWorker`. */
    isWorkerBlocked: () => Promise<boolean>;
    /** Set by `openWithWorker`: how often the app has asked for its worker. */
    looks: number;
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
  titles: { list: 'Locations', new: 'Add location', detail: 'Location', edit: 'Edit location' },
  notFound: 'Location not found',
  times: /^(Opens|Closes) on/,
  noData: 'The demo data did not load',
  retry: 'Try again',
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
  titles: { list: 'المواقع', new: 'إضافة موقع', detail: 'الموقع', edit: 'تعديل الموقع' },
  notFound: 'الموقع غير موجود',
  times: /^وقت (الفتح|الإغلاق) يوم/,
  noData: 'لم يتم تحميل بيانات العرض التجريبي',
  retry: 'حاول مرة أخرى',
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

/** From the next request on, the mock API answers as a slow network does. */
const slowDown = (page: Page, latencyMs = 1000) =>
  page.evaluate(
    (behaviour) => sessionStorage.setItem('gy-mock-behaviour', behaviour),
    JSON.stringify({ latencyMs }),
  );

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
      await expect(page.locator('html')).toHaveAttribute('data-gy-mode', mode);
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

  test(`${name}: each page is in the shell, with one title and one main region`, async ({
    page,
  }) => {
    await page.goto(locations);
    const href = await rows(page).first().getAttribute('href');
    const detail = `${tenant.origin}${href}`;
    for (const [address, title] of [
      [locations, site.titles.list],
      [`${locations}/new`, site.titles.new],
      [detail, site.titles.detail],
      [`${detail}/edit`, site.titles.edit],
    ] as const) {
      await page.goto(address);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('main, [role="main"]')).toHaveCount(1);
      await expect(page).toHaveTitle(`${title} · ${tenant.name}`);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex, nofollow',
      );
      const marked = page.getByRole('navigation').locator('a[aria-current="page"]');
      await expect(marked).toHaveText(site.list);
    }
  });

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

for (const site of [sites[0], sites[2]]) {
  test(`the two times of a day are in line, each label on one line, in ${site.locale}`, async ({
    page,
  }) => {
    // Monday to Friday, one after the other.
    const times = page.getByLabel(site.times);
    const labels = page.getByRole('main').locator('label').filter({ hasText: site.times });
    for (const width of [340, 360, 1280]) {
      // Before the page is opened: after a change of the width, the side bar takes a moment to go.
      await page.setViewportSize({ width, height: 740 });
      await page.goto(`${site.tenant.origin}/${site.locale}/admin/locations/new`);
      await expect(times).toHaveCount(10);
      await expect(labels).toHaveCount(10);
      const tops = await times.evaluateAll((all) => all.map((one) => one.getBoundingClientRect()));
      for (let day = 0; day < tops.length; day += 2) {
        const [opens, closes] = tops.slice(day, day + 2);
        // Next to each other, or one below the other. Never next to each other at two heights.
        expect(closes?.top === opens?.top || Number(closes?.top) >= Number(opens?.bottom)).toBe(
          true,
        );
      }
      const heights = await labels.evaluateAll((all) => all.map((one) => one.clientHeight));
      expect(Math.max(...heights)).toBe(Math.min(...heights));
    }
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
  await expect(page.getByRole('link', { name: 'Add location' })).toBeFocused();
});

test('the focus goes to the title of each page, also when it comes with the data', async ({
  page,
}) => {
  const title = page.locator('h1:visible');
  const expectTitle = async (text: string) => {
    await expect(title).toHaveText(text);
    await expect(title).toBeFocused();
  };
  await page.goto(`${local.northlight.origin}/en/admin`);
  await expectHydrated(page);
  await expect(title).not.toBeFocused();
  const sideBar = page.getByRole('navigation', { name: 'Back office' });
  await sideBar.getByRole('link', { name: 'Locations' }).press('Enter');
  await expectTitle('Locations');
  await expect(sideBar.locator('[aria-current="page"]')).toHaveText('Locations');
  // The next page waits for its data, and until then it has no title.
  await slowDown(page);
  await rows(page).first().press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expectTitle('Anaheim');
  await page.getByRole('link', { name: 'Edit' }).press('Enter');
  await expectTitle('Edit Anaheim');
  await page.goBack();
  await expectTitle('Anaheim');
  await page.goBack();
  await expectTitle('Locations');
  // A filter changes the address too, but the visitor stays in the field.
  const search = page.getByRole('searchbox', { name: english.search });
  await search.fill('burbank');
  await expect(page).toHaveURL(/search=burbank/);
  await expect(rows(page)).toHaveText(['Burbank Main']);
  await expect(search).toBeFocused();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
  await page.keyboard.type('Overview');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expectTitle('Back office');
});

test('a visitor who has gone on before the data came keeps the focus', async ({ page }) => {
  await page.goto(list);
  await expect(rows(page)).toHaveCount(10);
  await slowDown(page);
  await rows(page).first().press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  const link = page.getByRole('navigation').getByRole('link', { name: 'Overview' });
  await link.focus();
  await expect(page.locator('h1:visible')).toHaveText('Anaheim');
  await expect(link).toBeFocused();
});

test('"Try again" gives its focus to the title of the location', async ({ page }) => {
  await page.goto(list);
  const href = await rows(page).first().getAttribute('href');
  await page.evaluate(() => {
    const behaviour = JSON.stringify({ failures: { getLocation: 'forbidden' } });
    sessionStorage.setItem('gy-mock-behaviour', behaviour);
  });
  await page.goto(`${local.northlight.origin}${href}`);
  const retry = page.getByRole('button', { name: 'Try again' });
  await retry.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(retry).toBeVisible();
  await page.evaluate(() => sessionStorage.clear());
  await retry.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Anaheim' })).toBeFocused();
});

/** Next.js keeps the last pages, with what was typed into them. */
test('a form that is done starts anew, and one that was left is still there', async ({ page }) => {
  await page.goto(list);
  const title = page.locator('h1:visible');
  const name = page.getByRole('textbox', { name: 'Name' });
  const sideBar = page.getByRole('navigation', { name: 'Back office' });
  const add = page.getByRole('main').getByRole('link', { name: 'Add location' });
  await add.click();
  await name.fill('Draft');
  await sideBar.getByRole('link', { name: 'Locations' }).click();
  await expect(title).toHaveText('Locations');
  await add.click();
  await expect(name).toHaveValue('Draft');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Discard changes' }).click();
  await expect(title).toHaveText('Locations');
  await expect(title).toBeFocused();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await add.click();
  await expect(name).toHaveValue('');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  // The second change starts from the version that the first one has made.
  await page.goto(list);
  await rows(page).first().click();
  for (const bays of ['7', '8']) {
    await page.getByRole('link', { name: 'Edit' }).click();
    await page.getByRole('spinbutton', { name: 'Prep bays' }).fill(bays);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(title).toHaveText('Anaheim');
    await expect(title).toBeFocused();
    await expect(page.getByRole('definition').getByText(bays, { exact: true })).toBeVisible();
  }
});

test('on a phone, the drawer, a dialog and a toast work on top of each other', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  // No data on this page, so the mock API starts with the dialog.
  await page.goto(`${local.northlight.origin}/en/admin`);
  await expectHydrated(page);
  await page.locator('button[aria-controls][aria-expanded="false"]').first().click();
  const drawer = page.getByRole('dialog');
  const reset = drawer.getByRole('button', { name: 'Reset demo data' });
  const question = page.getByRole('alertdialog');
  await reset.press('Enter');
  await expect(question.getByRole('button', { name: 'Keep my changes' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(drawer).toBeVisible();
  await expect(reset).toBeFocused();

  await reset.press('Enter');
  await question.getByRole('button', { name: 'Reset demo data' }).press('Enter');
  await expect(question).toBeHidden();
  await expect(reset).toBeFocused();
  await expect(toast(page)).toContainText('The demo data was reset.');
  // The rest of the page is inert behind the drawer, so it is announced in there.
  await expect(drawer.getByRole('status').filter({ hasText: 'was reset' })).toHaveCount(1);

  await drawer.getByRole('link', { name: 'Locations' }).press('Enter');
  await expect(drawer).toBeHidden();
  const title = page.locator('h1:visible');
  await expect(title).toHaveText('Locations');
  await expect(title).toBeFocused();
  // The toast belongs to the shell and not to the page that was left.
  const message = toast(page).getByText('The demo data was reset.');
  await expect(message).toBeVisible();
  await toast(page).getByRole('button').click();
  await expect(message).toBeHidden();
});

test('a page of the shell without data starts no mock API', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto(`${local.northlight.origin}/en/admin`, { waitUntil: 'networkidle' });
  expect(requests).not.toContain('/mockServiceWorker.js');
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);

  // The next page comes ahead only when the visitor is about to open it.
  expect(requests).not.toContain('/en/admin/locations');
  await page.getByRole('navigation').getByRole('link', { name: 'Locations' }).hover();
  await expect.poll(() => requests).toContain('/en/admin/locations');
});

test.describe('a page that no worker controls does not reload itself', () => {
  const takeover = 'event.waitUntil(self.clients.claim())';
  const script = readFileSync(
    path.join(import.meta.dirname, '../public/mockServiceWorker.js'),
    'utf8',
  );
  const release = (page: Page) =>
    page.evaluate(() => new BroadcastChannel('gy-test').postMessage('go'));

  /**
   * A page of the shell that starts no mock API. The worker that the test registers there stays in one
   * state until the test changes it, so the Locations always meet that state.
   */
  async function openWithWorker(page: Page, answer: (route: Route) => Promise<void>) {
    expect(script).toContain(takeover);
    await page.context().route('**/mockServiceWorker.js', answer, { times: 1 });
    await page.goto(`${local.northlight.origin}/en/admin`);
    await expectHydrated(page);
    await page.evaluate(() => {
      const workers = navigator.serviceWorker;
      workers.register('/mockServiceWorker.js');
      window.looks = 0;
      const count =
        <Args extends unknown[], Result>(look: (...args: Args) => Result) =>
        (...args: Args) => {
          window.looks += 1;
          return look.apply(workers, args);
        };
      workers.register = count(workers.register);
      workers.getRegistration = count(workers.getRegistration);
    });
    let documents = 0;
    page.on('request', (request) => {
      documents += request.isNavigationRequest() ? 1 : 0;
    });
    return {
      openList: () => page.getByRole('navigation').getByRole('link', { name: 'Locations' }).click(),
      /** The mock API has started and looks for its worker. */
      looked: () => expect.poll(() => page.evaluate(() => window.looks)).toBeGreaterThan(0),
      async expectSamePage() {
        await expect(rows(page)).toHaveCount(10);
        expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
        expect(documents).toBe(0);
      },
    };
  }

  const stateOfWorker = (page: Page) =>
    page.evaluate(async () => {
      const [registration] = await navigator.serviceWorker.getRegistrations();
      return registration && (registration.active?.state ?? 'no worker');
    });

  /** The worker is ready and takes over the pages only after `release`. */
  const waiting = script.replace(
    takeover,
    `event.waitUntil(new Promise((go) => {
      new BroadcastChannel('gy-test').onmessage = go
    }).then(() => self.clients.claim()))`,
  );

  test('while the script of the worker is on its way', async ({ page }) => {
    const arrived = Promise.withResolvers<void>();
    const { openList, looked, expectSamePage } = await openWithWorker(page, async (route) => {
      await arrived.promise;
      await route.fulfill({ contentType: 'text/javascript', body: waiting });
    });
    await expect.poll(() => stateOfWorker(page)).toBe('no worker');
    // The harm is done when the script arrives after the app has looked, and before MSW looks.
    await page.evaluate(() => {
      const workers = navigator.serviceWorker;
      const all = workers.getRegistrations.bind(workers);
      workers.getRegistrations = async () => {
        let found = await all();
        while (!found[0]?.active) {
          await new Promise((next) => setTimeout(next, 10));
          found = await all();
        }
        return found;
      };
    });
    await openList();
    await looked();
    arrived.resolve();
    await expect.poll(() => stateOfWorker(page)).toBe('activating');
    // Time for MSW to look, if nothing keeps it from that.
    await page.evaluate(() => new Promise((done) => setTimeout(done, 500)));
    await release(page);
    await expectSamePage();
  });

  test('while the worker is about to take over', async ({ page }) => {
    const { openList, looked, expectSamePage } = await openWithWorker(page, (route) =>
      route.fulfill({ contentType: 'text/javascript', body: waiting }),
    );
    await expect.poll(() => stateOfWorker(page)).toBe('activating');
    await openList();
    await looked();
    await release(page);
    await expectSamePage();
  });

  test('when the worker has taken over before the page was there', async ({ page }) => {
    // One that does not take over leaves the page as one that came too late.
    const { openList, expectSamePage } = await openWithWorker(page, (route) =>
      route.fulfill({ contentType: 'text/javascript', body: script.replace(takeover, '') }),
    );
    await expect.poll(() => stateOfWorker(page)).toBe('activated');
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
    await openList();
    await expectSamePage();
  });
});

// The next two do the same as a visitor. They do not meet the bad state every time, so the tests above
// are the ones that prove it.
test('a page opened while the worker is being installed does not reload itself', async ({
  page,
  context,
}) => {
  // The next page is asked for before the worker is there, and is ready before the worker takes it over.
  const code = readFileSync(
    path.join(import.meta.dirname, '../public/mockServiceWorker.js'),
    'utf8',
  );
  const takeover = 'event.waitUntil(self.clients.claim())';
  expect(code).toContain(takeover);
  const slow = code.replace(
    takeover,
    'event.waitUntil(new Promise((done) => setTimeout(done, 3000)).then(() => self.clients.claim()))',
  );
  const asked = Promise.withResolvers<void>();
  await context.route('**/mockServiceWorker.js', async (route) => {
    asked.resolve();
    await new Promise((done) => setTimeout(done, 300));
    await route.fulfill({ contentType: 'text/javascript', body: slow });
  });
  await page.goto(list, { waitUntil: 'commit' });
  await asked.promise;

  let pages = 0;
  page.on('request', (request) => {
    pages += request.isNavigationRequest() ? 1 : 0;
  });
  await page.goto(`${list}?sort=-name`);
  await expect(rows(page)).toHaveCount(10);
  expect(pages).toBe(1);
});

test('a page that the worker does not control takes a new one and does not reload itself', async ({
  page,
  context,
}) => {
  await page.goto(list);
  await expect(rows(page)).toHaveCount(10);
  let pages = 0;
  page.on('request', (request) => {
    pages += request.isNavigationRequest() ? 1 : 0;
  });
  // As with Shift: the worker is there and active, and the page is not under its control. A page that is
  // asked for just before the worker is ready is in the same state.
  const browser = await context.newCDPSession(page);
  const loaded = page.waitForEvent('load');
  await browser.send('Page.reload', { ignoreCache: true });
  await loaded;
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await expect(rows(page)).toHaveCount(10);
  expect(pages).toBe(1);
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

test.describe('where the browser refuses storage', () => {
  for (const site of [sites[0], sites[2]]) {
    test(`${site.tenant.name} in ${site.locale}: every page has its shell and says that there is no data`, async ({
      page,
    }) => {
      const errors: unknown[] = [];
      page.on('pageerror', (error) => errors.push(error));
      await refuseStorage(page);
      for (const path of ['', '/new', '/loc_unknown', '/loc_unknown/edit']) {
        await page.goto(`${site.tenant.origin}/${site.locale}/admin/locations${path}`);
        await expect(page.evaluate(() => sessionStorage.length)).rejects.toThrow('sandboxed');
        const title = page.getByRole('heading', { level: 1, name: site.noData });
        await expect(title).toBeVisible();
        await expect(page.getByRole('main')).toHaveCount(1);
        await expect(page.getByRole('navigation').locator('a[aria-current="page"]')).toHaveText(
          site.list,
        );
        // Trying again changes nothing here, and does not lose the focus.
        await page.getByRole('button', { name: site.retry }).press('Enter');
        await expect(title).toBeFocused();
      }
      expect(errors).toEqual([]);
      // Next.js may still be loading a page ahead.
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    });
  }

  test('a refused database is said, and a refused storage of the tab changes nothing', async ({
    page,
    context,
  }) => {
    const errors: unknown[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await context.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', {
        get: () => {
          throw new DOMException('Refused', 'SecurityError');
        },
      });
    });
    await page.goto(list);
    await expect(page.evaluate(() => sessionStorage.length)).rejects.toThrow('Refused');
    await expect(rows(page)).toHaveCount(10);
    await context.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('Refused', 'SecurityError');
      };
    });
    await page.goto(list);
    await expect(page.getByRole('heading', { level: 1, name: english.noData })).toBeVisible();
    expect(errors).toEqual([]);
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

for (const site of [sites[0], sites[2]]) {
  const locations = `${site.tenant.origin}/${site.locale}/admin/locations`;

  test(`the server sends all of the list but its rows, in ${site.locale}`, async ({ page }) => {
    const allowScripts = await holdBackScripts(page, 0);
    await page.goto(locations, { waitUntil: 'commit' });
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(site.list);
    await expect(page.getByRole('link', { name: site.add })).toBeVisible();
    // A font that arrives between the two boxes changes the width of the button, and so of the title.
    // The rows cannot come meanwhile, because the scripts that ask for them are still held back.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // Without the address nobody knows what is in it, so a text would be thrown away.
    const search = page.getByRole('searchbox', { name: site.search });
    await expect(search).toBeDisabled();
    const table = page.getByRole('table');
    await expect(table).toHaveAttribute('aria-busy', 'true');
    // One pulse for each row of placeholders. One for each cell holds up a slow phone (DEC-56).
    const pulses = () =>
      table.evaluate((element) => element.getAnimations({ subtree: true }).length);
    await expect.poll(pulses).toBe(10);
    const before = await title.elementHandle();
    const tableBefore = await table.elementHandle();
    const box = await title.boundingBox();

    allowScripts();
    await expect(rows(page)).toHaveCount(10);
    // React keeps the title. One that it replaced would be painted a second time.
    expect(await title.evaluate((now, first) => now === first, before)).toBe(true);
    expect(await title.boundingBox()).toEqual(box);
    // It keeps the table too. Drawing it again takes a slow phone a quarter of a second.
    expect(await table.evaluate((now, first) => now === first, tableBefore)).toBe(true);
    await expect(search).toBeEnabled();
  });

  test(`nothing typed before React starts is lost or sent, in ${site.locale}`, async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.isNavigationRequest()) {
        requests.push(`${request.method()} ${request.url()}`);
      }
    });
    const allowScripts = await holdBackScripts(page, 0);
    await page.goto(`${locations}/new`, { waitUntil: 'commit' });
    const name = page.getByRole('textbox', { name: site.name });
    await expect(name).toBeVisible();
    // As above: no font may arrive between the two boxes.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(name).toBeDisabled();
    await expect(page.getByRole('button', { name: site.create })).toBeDisabled();
    const box = await name.boundingBox();
    await name.click({ force: true });
    await page.keyboard.type('Riverside');
    await page.keyboard.press('Enter');
    await expect(name).toHaveValue('');
    // Even a browser that sent it would not write the fields into the address.
    expect(await page.locator('form').getAttribute('method')).toBe('post');

    allowScripts();
    await expect(name).toBeEnabled();
    expect(await name.boundingBox()).toEqual(box);
    await name.fill('Riverside');
    await expect(name).toHaveValue('Riverside');
    expect(requests).toEqual([`GET ${locations}/new`]);
    await expect(page).toHaveURL(`${locations}/new`);
  });
}

test.describe('leaving before the answer', () => {
  const sideBar = (page: Page) => page.getByRole('navigation', { name: 'Back office' });
  const title = (page: Page) => page.locator('h1:visible');

  /** From the list, so that there is a page to go back to. */
  async function saveSlowly(page: Page) {
    await page.goto(list);
    await page.getByRole('main').getByRole('link', { name: 'Add location' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill('Aardvark Yard');
    await page.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
    await page.getByRole('textbox', { name: 'City' }).fill('Riverside');
    await slowDown(page, 2000);
    await page.getByRole('button', { name: 'Add location' }).click();
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  }

  for (const [way, leave, address, heading] of [
    ['Back', (page: Page) => page.goBack(), list, 'Locations'],
    [
      'the side bar',
      (page: Page) => sideBar(page).getByRole('link', { name: 'Overview' }).click(),
      `${local.northlight.origin}/en/admin`,
      'Back office',
    ],
  ] as const) {
    test(`by ${way} stays where the visitor went, and the form is new`, async ({ page }) => {
      await saveSlowly(page);
      await leave(page);
      await expect(title(page)).toHaveText(heading);
      const focused = await page.evaluateHandle(() => document.activeElement);
      await expect(toast(page)).toContainText('Aardvark Yard was added.');
      await expect(page).toHaveURL(address);
      await expect(title(page)).toHaveText(heading);
      expect(await focused.evaluate((element) => element === document.activeElement)).toBe(true);

      await page.evaluate(() => sessionStorage.clear());
      await sideBar(page).getByRole('link', { name: 'Locations' }).click();
      await expect(rows(page).first()).toHaveText('Aardvark Yard');
      const add = page.getByRole('main').getByRole('link', { name: 'Add location' });
      await add.click();
      const name = page.getByRole('textbox', { name: 'Name' });
      await expect(name).toHaveValue('');
      await name.fill('Draft');
      await sideBar(page).getByRole('link', { name: 'Locations' }).click();
      await expect(title(page)).toHaveText('Locations');
      await add.click();
      await expect(name).toHaveValue('Draft');
    });
  }

  /** The next page as on a slow network: asked for, and not there until `release`. */
  async function holdBack(page: Page, path: RegExp) {
    const asked = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();
    await page.context().route(
      (url) => path.test(url.pathname),
      async (route) => {
        asked.resolve();
        await released.promise;
        await route.continue();
      },
    );
    return { asked: asked.promise, release: released.resolve };
  }

  /** The list and the page of a location. */
  const beforeTheForm = /^\/en\/admin\/locations(\/loc_\w+)?$/;

  /** Counts what changes data. */
  function countChanges(page: Page): { readonly sent: string[] } {
    const sent: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/') && request.method() !== 'GET') {
        sent.push(request.method());
      }
    });
    return { sent };
  }

  type Fail = (route: Route) => Promise<void>;

  const changes = {
    'a new location': {
      saved: 'Aardvark Yard was added.',
      afterCancel: 'Locations',
      submit: 'Add location',
      open: async (page: Page) => {
        await page.goto(list);
        await page.getByRole('main').getByRole('link', { name: 'Add location' }).click();
        await expect(title(page)).toHaveText('Add location');
      },
      fillIn: async (page: Page) => {
        await page.getByRole('textbox', { name: 'Name' }).fill('Aardvark Yard');
        await page.getByRole('textbox', { name: 'Street' }).fill('5 Market Row');
        await page.getByRole('textbox', { name: 'City' }).fill('Riverside');
      },
    },
    'a change': {
      saved: 'Aardvark Yard was saved.',
      afterCancel: 'Anaheim',
      submit: 'Save changes',
      open: async (page: Page) => {
        await page.goto(list);
        await page.getByRole('button', { name: 'Actions for Anaheim' }).click();
        await page.getByRole('menuitem', { name: 'Edit' }).click();
        await expect(title(page)).toHaveText('Edit Anaheim');
      },
      fillIn: (page: Page) => page.getByRole('textbox', { name: 'Name' }).fill('Aardvark Yard'),
    },
  } as const;

  for (const [what, { open, fillIn, submit: label, saved, afterCancel }] of Object.entries(
    changes,
  )) {
    for (const [way, leave] of [
      ['a link', (page: Page) => sideBar(page).getByRole('link', { name: 'Operations' }).click()],
      [
        'the command palette',
        async (page: Page) => {
          await page.getByRole('button', { name: 'Search' }).click();
          await page.getByRole('combobox').fill('Operations');
          await page.getByRole('option', { name: 'Operations' }).click();
        },
      ],
    ] as const) {
      test(`${what}: ${way} to a page that is still loading counts as leaving`, async ({
        page,
      }) => {
        await open(page);
        await fillIn(page);
        const submit = page.getByRole('button', { name: label });
        const form = page.url();
        const next = await holdBack(page, /^\/en\/ops$/);
        await slowDown(page, 1500);
        await submit.click();
        await leave(page);
        await next.asked;
        // The answer comes first.
        await expect(toast(page)).toContainText(saved);
        await expect(page).toHaveURL(form);
        await expect(submit).toBeDisabled();
        next.release();
        await expect(title(page)).toHaveText('Operations');
        await expect(page).toHaveURL(`${local.northlight.origin}/en/ops`);
      });
    }

    /** Asks for Operations while the network fails. The browser then asks whether to leave. */
    async function askInVain(page: Page, choose: 'accept' | 'dismiss', fail: Fail) {
      await page.context().route((url) => url.pathname === '/en/ops', fail);
      const answered = page.waitForEvent('dialog').then(async (dialog) => {
        expect(dialog.type()).toBe('beforeunload');
        await dialog[choose]();
      });
      await sideBar(page).getByRole('link', { name: 'Operations' }).click();
      await answered;
    }

    test(`${what}: stay when the next page does not load, then save`, async ({ page }) => {
      await open(page);
      await fillIn(page);
      await askInVain(page, 'dismiss', (route) => route.abort());
      const { sent } = countChanges(page);
      await page.getByRole('button', { name: label }).click();
      await expect(toast(page)).toContainText(saved);
      await expect(title(page)).toHaveText('Aardvark Yard');
      await expect(page).toHaveURL(/\/locations\/loc_\w+$/);
      expect(sent).toHaveLength(1);
    });

    test(`${what}: stay when the next page does not load, then cancel`, async ({ page }) => {
      await open(page);
      await fillIn(page);
      await askInVain(page, 'dismiss', (route) => route.fulfill({ status: 500, body: 'no' }));
      await page.getByRole('button', { name: 'Cancel' }).click();
      await page.getByRole('button', { name: 'Discard changes' }).click();
      await expect(title(page)).toHaveText(afterCancel);
      await expect(page.locator('form:visible')).toHaveCount(0);
    });

    test(`${what}: leave when the next page loads slowly, while it is saved`, async ({ page }) => {
      await open(page);
      await fillIn(page);
      await slowDown(page, 1500);
      await page.getByRole('button', { name: label }).click();
      const released = Promise.withResolvers<void>();
      // While the browser loads a page, Playwright can read nothing of the one on show but its address.
      const moved = page.waitForEvent('framenavigated', (frame) => /\/loc_\w+$/.test(frame.url()));
      await askInVain(page, 'accept', async (route) => {
        // Next.js asks for the content first, and leaves the page to the browser when that fails.
        if (route.request().headers().rsc) {
          return route.abort();
        }
        await released.promise;
        return route.continue();
      });
      await moved;
      released.resolve();
      await expect(title(page)).toHaveText('Operations');
      await expect(page).toHaveURL(`${local.northlight.origin}/en/ops`);
    });

    test(`${what}: saved while the next page leads back to the form`, async ({ page }) => {
      await open(page);
      await fillIn(page);
      const form = page.url();
      const next = Promise.withResolvers<void>();
      await page.context().route(
        (url) => url.pathname === '/en/ops',
        async (route) => {
          await next.promise;
          await route.fulfill({
            status: 307,
            headers: { location: form + new URL(route.request().url()).search },
          });
        },
      );
      await sideBar(page).getByRole('link', { name: 'Operations' }).click();
      const submit = page.getByRole('button', { name: label });
      await submit.click();
      await expect(toast(page)).toContainText(saved);
      await expect(submit).toBeDisabled();
      next.resolve();
      await expect(title(page)).toHaveText('Aardvark Yard');
    });

    test(`${what}: discarded while a link loads, goes where the link leads`, async ({ page }) => {
      await open(page);
      await fillIn(page);
      const form = page.url();
      const next = await holdBack(page, /^\/en\/ops$/);
      await sideBar(page).getByRole('link', { name: 'Operations' }).click();
      await next.asked;
      await page.getByRole('button', { name: 'Cancel' }).click();
      await page.getByRole('button', { name: 'Discard changes' }).click();
      await expect(page.getByRole('button', { name: label })).toBeDisabled();
      await expect(page).toHaveURL(form);
      next.release();
      await expect(title(page)).toHaveText('Operations');
      await expect(page).toHaveURL(`${local.northlight.origin}/en/ops`);
    });

    test(`${what}: Back to a page that is still loading counts as leaving`, async ({ page }) => {
      await open(page);
      const next = await holdBack(page, beforeTheForm);
      // Next.js has kept the page before, and has a copy of it. After this it has neither.
      await page.reload();
      await fillIn(page);
      await slowDown(page, 1500);
      const form = page.locator('form:visible');
      await page.getByRole('button', { name: label }).click();
      await page.evaluate(() => history.back());
      await next.asked;
      await expect(toast(page)).toContainText(saved);
      await expect(form).toBeVisible();
      next.release();
      await expect(form).toBeHidden();
      await expect(title(page)).toHaveText('Locations');
      await expect(page).toHaveURL(list);
    });

    test(`${what}: saves once, however long the next page takes`, async ({ page }) => {
      await open(page);
      const next = await holdBack(page, beforeTheForm);
      await page.reload();
      await fillIn(page);
      const submit = page.getByRole('button', { name: label });
      const form = page.url();
      const { sent } = countChanges(page);
      await submit.click();
      await expect(toast(page)).toContainText(saved);
      await expect(submit).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Cancel' })).toBeDisabled();
      await submit.click({ force: true });
      await page.getByRole('textbox', { name: 'Name' }).press('Enter');
      await expect(page).toHaveURL(form);
      next.release();
      await expect(title(page)).toHaveText('Aardvark Yard');
      expect(sent).toHaveLength(1);
      await expect(page.getByRole('alert').filter({ hasText: 'was not saved' })).toHaveCount(0);
    });
  }

  test('stays where the visitor went while a location is deleted', async ({ page }) => {
    await page.goto(list);
    await rows(page).first().click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await slowDown(page, 2000);
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Delete location' }).click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    // The page behind the dialog is inert, so only the browser itself leads away.
    await page.goBack();
    await expect(title(page)).toHaveText('Locations');
    await page.evaluate(() => sessionStorage.clear());
    await sideBar(page).getByRole('link', { name: 'Overview' }).click();
    await expect(title(page)).toHaveText('Back office');
    await expect(toast(page)).toContainText('Anaheim was deleted.');
    await expect(page).toHaveURL(`${local.northlight.origin}/en/admin`);
    await page.goBack();
    await expect(rows(page).first()).toHaveText('Burbank Main');
  });

  test('a page whose location is gone starts at its title', async ({ page }) => {
    await page.goto(list);
    await rows(page).first().click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete location' }).click();
    await expect(title(page)).toHaveText('Locations');
    await page.goBack();
    await expect(title(page)).toHaveText('Location not found');
    await expect(title(page)).toBeFocused();
  });
});
