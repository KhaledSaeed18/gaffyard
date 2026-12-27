import { demoUsers } from '@gaffyard/mock-api/demo-users';
import { tenants } from '@gaffyard/mock-api/tenants';
import { expect, test } from '@playwright/test';
import { expectHydrated, sahra, signInPages, sites } from './sites';

const usersOf = (slug: string) => {
  const tenant = tenants.find((known) => known.slug === slug);
  return tenant ? demoUsers(tenant) : [];
};
const nameOf = (slug: string, role: string) =>
  usersOf(slug).find((user) => user.role === role)?.name ?? '';

for (const { tenant, locale, signIn } of sites) {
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
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of signInPages) {
      await page.goto(`${home}/${path}`);
      await expectHydrated(page);
      const title = path === 'sign-in' ? signIn.title : signIn.signedOut;
      await expect(page).toHaveTitle(`${title} · ${tenant.name}`);
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.getByRole('banner').getByRole('link')).toHaveAttribute(
        'href',
        `/${locale}`,
      );
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      const robots = page.locator('meta[name="robots"]');
      await expect(robots).toHaveAttribute('content', 'noindex, nofollow');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBe(0);
    }
    await page.getByRole('main').getByRole('link', { name: signIn.title }).click();
    await expect(page).toHaveURL(`${home}/sign-in`);
    await expect(page.locator('h1:visible')).toBeFocused();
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
    // Astryx puts the role on a part of the banner, and the focus is on the whole of it.
    await expect(page.locator(':focus').getByRole('alert')).toHaveCount(1);
    await expect(page).toHaveURL(`${home}/sign-in`);
  });
}

test('a link that names another site in returnTo leads to the start page', async ({ page }) => {
  for (const target of ['//evil.example/admin', '/\\evil.example', 'https://evil.example']) {
    await page.goto(`${sahra.origin}/en/sign-in?returnTo=${encodeURIComponent(target)}`);
    await expectHydrated(page);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page, target).toHaveURL(`${sahra.origin}/en/admin`);
  }
});

test('the page that was asked for survives a change of the language', async ({ page }) => {
  await page.goto(`${sahra.origin}/en/sign-in?returnTo=%2Fops`);
  await expectHydrated(page);
  await page.getByRole('link', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await expect(page).toHaveURL(`${sahra.origin}/ar/ops`);
});
