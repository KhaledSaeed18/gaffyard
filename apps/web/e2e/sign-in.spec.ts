import { demoUsers } from '@gaffyard/mock-api/demo-users';
import { tenants } from '@gaffyard/mock-api/tenants';
import { expect, test } from '@playwright/test';
import { cutOffTexts, expectHydrated, sahra, signInPages, sites } from './sites';

const usersOf = (slug: string) => {
  const tenant = tenants.find((known) => known.slug === slug);
  return tenant ? demoUsers(tenant) : [];
};
const nameOf = (slug: string, role: string) =>
  usersOf(slug).find((user) => user.role === role)?.name ?? '';

for (const { tenant, locale, signIn, goHome } of sites) {
  const home = `${tenant.origin}/${locale}`;
  const name = `${tenant.name} in ${locale}`;
  const { slug } = tenant;

  test(`${name}: a visitor signs in as somebody and gets the page that was asked for`, async ({
    page,
    context,
  }) => {
    await page.goto(`${home}/sign-in?returnTo=${encodeURIComponent('/admin/locations?q=a')}`);
    await expectHydrated(page);
    await expect(page.getByRole('main').getByRole('radio')).toHaveCount(usersOf(slug).length);
    await page.getByRole('radio', { name: nameOf(slug, 'warehouse') }).check();
    await page.evaluate(() => Object.assign(window, { isSameDocument: true }));
    const before = Date.now() / 1000;
    await page.getByRole('button', { name: signIn.action }).click();
    await expect(page).toHaveURL(`${home}/admin/locations?q=a`);
    // Nothing that the page before had in memory is left.
    expect(await page.evaluate(() => 'isSameDocument' in window)).toBe(false);
    const cookie = (await context.cookies()).find((stored) => stored.name === 'gy-demo-user');
    const warehouse = usersOf(slug).find(({ role }) => role === 'warehouse');
    expect(cookie?.value).toMatch(new RegExp(`^${warehouse?.id}\\.\\d+$`));
    expect(cookie).toMatchObject({ path: '/', sameSite: 'Lax', domain: new URL(home).hostname });
    expect(Math.abs((cookie?.expires ?? 0) - before - 28_800)).toBeLessThan(60);
  });

  test(`${name}: the keyboard alone is enough, and each user has a start page`, async ({
    page,
  }) => {
    for (const { role, start } of [
      { role: 'owner', start: 'admin' },
      { role: 'account_crew', start: 'account' },
    ]) {
      await page.goto(`${home}/sign-in`);
      await expectHydrated(page);
      const radio = page.getByRole('radio', { name: nameOf(slug, role) });
      await page.getByRole('main').getByRole('radio', { checked: true }).focus();
      // The first user is chosen from the start.
      while (!(await radio.isChecked())) {
        await page.keyboard.press('ArrowDown');
      }
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(`${home}/${start}`);
    }
  });

  test(`${name}: the pages have a title and landmarks, and fit on a phone`, async ({ page }) => {
    for (const path of signInPages) {
      await page.goto(`${home}/${path}`);
      await expectHydrated(page);
      const title = path === 'sign-in' ? signIn.title : signIn.signedOut;
      await expect(page).toHaveTitle(`${title} · ${tenant.name}`);
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(title);
      const homeLink = page.getByRole('banner').getByRole('link');
      await expect(homeLink).toHaveText(tenant.name);
      await expect(homeLink).toHaveAttribute('href', `/${locale}`);
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      const robots = page.locator('meta[name="robots"]');
      await expect(robots).toHaveAttribute('content', 'noindex, nofollow');
      for (const width of [320, 360]) {
        await page.setViewportSize({ width, height: 640 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} at ${width}`).toBe(0);
        expect(await cutOffTexts(page), `${path} at ${width}`).toEqual([]);
      }
    }
  });

  test(`${name}: the page after signing out says so, and does nothing`, async ({
    page,
    context,
  }) => {
    const [user] = usersOf(slug);
    const value = `${user?.id}.${Math.floor(Date.now() / 1000) + 3600}`;
    await context.addCookies([{ name: 'gy-demo-user', value, url: tenant.origin }]);
    await page.goto(`${home}/signed-out`, { waitUntil: 'networkidle' });
    await expectHydrated(page);
    // Any link could open it, so it must not be what signs somebody out.
    const cookies = await context.cookies(tenant.origin);
    expect(cookies.find((cookie) => cookie.name === 'gy-demo-user')?.value).toBe(value);
    const main = page.getByRole('main');
    await expect(main).toContainText(signIn.signedOutDescription);
    await main.getByRole('link', { name: goHome }).click();
    await expect(page).toHaveURL(home);
    await page.goBack();
    await main.getByRole('link', { name: signIn.title }).click();
    await expect(page).toHaveURL(`${home}/sign-in`);
    await expect(page.locator('h1:visible')).toBeFocused();
  });

  test(`${name}: the pages keep clear of the notch and the home indicator`, async ({ page }) => {
    const client = await page.context().newCDPSession(page);
    const setInsets = (insets: Record<string, number>) =>
      client.send('Emulation.setSafeAreaInsetsOverride', { insets });
    const boxOf = async (role: 'banner' | 'contentinfo') => {
      const box = await page.getByRole(role).boundingBox();
      if (!box) {
        throw new Error(`There is no ${role}`);
      }
      return { ...box, right: box.x + box.width, bottom: box.y + box.height };
    };
    for (const path of signInPages) {
      await page.setViewportSize({ width: 390, height: 844 });
      await setInsets({ top: 47, bottom: 34 });
      await page.goto(`${home}/${path}`);
      await expectHydrated(page);
      expect((await boxOf('banner')).y, path).toBeGreaterThanOrEqual(47);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      expect((await boxOf('contentinfo')).bottom, path).toBeLessThanOrEqual(844 - 34);
      await page.setViewportSize({ width: 844, height: 390 });
      await setInsets({ left: 47, right: 47, bottom: 21 });
      const footer = await boxOf('contentinfo');
      expect(footer.x, path).toBeGreaterThanOrEqual(47);
      expect(footer.right, path).toBeLessThanOrEqual(844 - 47);
    }
  });

  test(`${name}: a browser that keeps no cookies gets a message`, async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(document, 'cookie', { get: () => '', set: () => undefined });
    });
    await page.goto(`${home}/sign-in`);
    await expectHydrated(page);
    await page.getByRole('button', { name: signIn.action }).click();
    const alert = page.getByRole('main').getByRole('alert');
    await expect(alert).toContainText(signIn.failed);
    await expect(alert).toContainText(signIn.failedDescription);
    // Astryx puts the role on a part of the banner, and the focus is on the whole of it.
    await expect(page.locator(':focus').getByRole('alert')).toHaveCount(1);
    await expect(page).toHaveURL(`${home}/sign-in`);
  });
}

test('a text that is cut off is found, whichever side is missing', async ({ page }) => {
  const long = 'Quarterly statement';
  // The unit is the width of a letter, so that the fonts of each system give the same result.
  const font = 'font: 16px monospace; width: 11ch; overflow: hidden;';
  const box = `${font} height: 24px; line-height: 24px;`;
  const line = `${box} white-space: nowrap;`;
  const back = 'margin-inline-start: -4ch';
  const cut = {
    'at the end': `<p style="${line}">${long}</p>`,
    'at the end, with dots': `<p style="${line} text-overflow: ellipsis">${long}</p>`,
    'at the end, from right to left': `<p dir="rtl" style="${line}">كشف حساب ربع سنوي، كشف حساب ربع سنوي</p>`,
    'at the start': `<p style="${line}"><span style="${back}">Quarterly</span></p>`,
    'at the start, from right to left': `<p dir="rtl" style="${line}"><span style="${back}">كشف حساب</span></p>`,
    'a line below': `<p style="${box}">${long}</p>`,
    'the lower part of a line': `<p style="${box} height: 40px">${long}</p>`,
    'a line above': `<p style="${box} display: flex; align-items: flex-end"><span>${long}</span></p>`,
    'after two lines': `<p style="${font} display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2">${long} for all of us</p>`,
  };
  const whole = {
    'a box that is large enough': `<p style="${box} width: 30ch">${long}</p>`,
    'a text that wraps': `<p style="${font}">${long}</p>`,
    'a text for screen readers': `<p style="position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; white-space: nowrap">${long}</p>`,
  };
  const found: string[] = [];
  for (const [name, html] of Object.entries({ ...cut, ...whole })) {
    await page.setContent(html);
    if ((await cutOffTexts(page)).length > 0) {
      found.push(name);
    }
  }
  expect(found).toEqual(Object.keys(cut));
});

test('a link that names another site in returnTo leads to the start page', async ({ page }) => {
  for (const target of ['//evil.example/admin', '/\\evil.example', 'https://evil.example']) {
    await page.goto(`${sahra.origin}/en/sign-in?returnTo=${encodeURIComponent(target)}`);
    await expectHydrated(page);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page, target).toHaveURL(`${sahra.origin}/en/admin`);
  }
});

test('a path that no server can read leads to the start page', async ({ page }) => {
  await page.goto(`${sahra.origin}/en/sign-in?returnTo=${encodeURIComponent('/admin/%zz')}`);
  await expectHydrated(page);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(`${sahra.origin}/en/admin`);
  await expect(page.locator('h1:visible')).toHaveText('Back office');
});

test('the page that was asked for survives a change of the language', async ({ page }) => {
  await page.goto(`${sahra.origin}/en/sign-in?returnTo=%2Fops`);
  await expectHydrated(page);
  await page.getByRole('link', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await expect(page).toHaveURL(`${sahra.origin}/ar/ops`);
});
