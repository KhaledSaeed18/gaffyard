import { type BrowserContext, expect, type Page } from '@playwright/test';

/** What a visitor sees of each demo tenant in each language that it offers. */
const english = {
  locale: 'en',
  dir: 'ltr',
  tagline: 'Cinema and AV equipment for rent.',
  exampleRate: 'Example day rate',
  newTab: '(opens in new tab)',
  notFound: 'Page not found',
  goHome: 'Go to the start page',
  signIn: {
    title: 'Sign in',
    action: 'Sign in',
    notice: 'This is a demo. There is no password, and nothing here is protected.',
    failed: 'You are not signed in',
    failedDescription:
      'Your browser does not store cookies for this site. Allow them, then try again.',
    signedOut: 'You are signed out',
    signedOutDescription: 'Sign in again to go on with your work.',
  },
  areas: { account: 'Your account', ops: 'Operations', admin: 'Back office' },
  accountText: 'Your quotes, orders and invoices will be here.',
  signedOut: 'You are not signed in.',
  error: { title: 'Something went wrong', retry: 'Try again' },
  overview: 'Overview',
  search: 'Search',
  modes: { light: 'Light', dark: 'Dark', system: 'System' },
} as const;
const arabic = {
  locale: 'ar',
  dir: 'rtl',
  tagline: 'معدات السينما والصوت والصورة للإيجار.',
  exampleRate: 'مثال على سعر الإيجار اليومي',
  newTab: '(يُفتح في علامة تبويب جديدة)',
  notFound: 'الصفحة غير موجودة',
  goHome: 'الانتقال إلى صفحة البداية',
  signIn: {
    title: 'تسجيل الدخول',
    action: 'تسجيل الدخول',
    notice: 'هذا عرض تجريبي. لا توجد كلمة مرور، ولا شيء هنا محمي.',
    failed: 'لم يتم تسجيل دخولك',
    failedDescription:
      'متصفحك لا يحفظ ملفات تعريف الارتباط لهذا الموقع. اسمح بها ثم حاول مرة أخرى.',
    signedOut: 'تم تسجيل خروجك',
    signedOutDescription: 'سجّل الدخول من جديد لمتابعة عملك.',
  },
  areas: { account: 'حسابك', ops: 'العمليات', admin: 'الإدارة' },
  accountText: 'ستجد هنا عروض الأسعار والطلبات والفواتير الخاصة بك.',
  signedOut: 'لم تسجّل الدخول.',
  error: { title: 'حدث خطأ ما', retry: 'إعادة المحاولة' },
  overview: 'نظرة عامة',
  search: 'بحث',
  modes: { light: 'فاتح', dark: 'داكن', system: 'حسب النظام' },
} as const;

/** Each with the page background of its theme. */
export const northlight = {
  slug: 'northlight',
  name: 'Northlight Cine Rental',
  origin: 'http://northlight.gaffyard.example:3300',
  accent: 'rgb(29, 78, 216)',
  defaultMode: 'system',
  background: { light: 'rgb(241, 241, 241)', dark: 'rgb(27, 27, 27)' },
  defaultLocale: 'en',
  languages: ['en'],
} as const;
/** Its default mode is dark, whatever the system says. */
export const sahra = {
  slug: 'sahra',
  name: 'Sahra Studio Rentals',
  origin: 'http://sahra.gaffyard.example:3300',
  accent: 'rgb(15, 118, 110)',
  defaultMode: 'dark',
  background: { light: 'rgb(240, 240, 247)', dark: 'rgb(16, 16, 24)' },
  defaultLocale: 'ar',
  languages: ['ar', 'en'],
} as const;

export const sites = [
  {
    ...english,
    tenant: northlight,
    title: 'Cinema and AV equipment rental · Northlight Cine Rental',
    description: 'Cinema and AV equipment from Northlight Cine Rental.',
    price: '$485.00',
    // The example starts late in the evening in UTC, which is still the day before in the US.
    rental: 'A rental of 3 days from January 3, 2027 costs $485.00 for each day.',
  },
  {
    ...english,
    tenant: sahra,
    title: 'Cinema and AV equipment rental · Sahra Studio Rentals',
    description: 'Cinema and AV equipment from Sahra Studio Rentals.',
    price: 'AED 485.00',
    rental: 'A rental of 3 days from January 4, 2027 costs AED 485.00 for each day.',
  },
  {
    ...arabic,
    tenant: sahra,
    title: 'تأجير معدات السينما والصوت والصورة · Sahra Studio Rentals',
    description: 'معدات السينما والصوت والصورة من Sahra Studio Rentals.',
    price: '485.00 د.إ.',
    rental: 'الاستئجار لمدة 3 أيام ابتداءً من 4 يناير 2027 يكلّف 485.00 د.إ. عن كل يوم.',
  },
] as const;

export const areas = ['account', 'ops', 'admin'] as const;
/** The pages around signing in, which have a frame of their own. */
export const signInPages = ['sign-in', 'signed-out'] as const;

/** The text of a page without the invisible marks around an amount, and with plain spaces. */
export const plainText = (text: string) =>
  text.replace(/[\u061c\u200e\u200f]/g, '').replace(/\s+/g, ' ');

export async function choose(
  mode: 'light' | 'dark' | 'system',
  context: BrowserContext,
  origin: string,
) {
  await context.addCookies([{ name: 'gy-mode', value: mode, url: origin }]);
}

/** Everything the browser complains about, among it violations of the Content-Security-Policy. */
export function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(String(error)));
  return problems;
}

/**
 * The texts that are cut off because their box is too small, with or without "…". Such a page does not
 * scroll sideways, so its width says nothing about them.
 *
 * It does not see what `clip-path` or another element hides, nor anything under one pixel, because the
 * browser gives the sizes of a box in whole pixels. A `line-height` below the height of the font counts as
 * cut off, although the letters may be whole.
 */
export const cutOffTexts = (page: Page) =>
  page.locator('body *:visible').evaluateAll((elements) => {
    const isClipping = (overflow: string) => overflow === 'hidden' || overflow === 'clip';
    const clipsText = (element: Element) => {
      const { overflowX, overflowY } = getComputedStyle(element);
      return isClipping(overflowX) || isClipping(overflowY);
    };
    /** `scrollWidth` and `scrollHeight` leave out what is before the start of the box or above it. */
    const hasTextOutside = (box: Element) => {
      const { overflowX, overflowY } = getComputedStyle(box);
      const { left, right, top, bottom } = box.getBoundingClientRect();
      const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const { currentNode } = texts;
        let nearest = currentNode.parentElement;
        while (nearest && nearest !== box && !clipsText(nearest)) {
          nearest = nearest.parentElement;
        }
        const range = document.createRange();
        range.selectNodeContents(currentNode);
        const lines = nearest === box ? [...range.getClientRects()] : [];
        const isOutside = lines.some((line) => {
          // The box of a line is often higher than its letters, so its middle counts.
          const middle = (line.top + line.bottom) / 2;
          return (
            (isClipping(overflowX) && (line.left <= left - 1 || line.right >= right + 1)) ||
            (isClipping(overflowY) && (middle < top || middle > bottom))
          );
        });
        if (isOutside) {
          return true;
        }
      }
      return false;
    };
    return elements
      .filter((element) => {
        const { overflowX, overflowY, textOverflow } = getComputedStyle(element);
        const isTooNarrow =
          (textOverflow === 'ellipsis' || isClipping(overflowX)) &&
          element.scrollWidth > element.clientWidth;
        const isTooLow = isClipping(overflowY) && element.scrollHeight > element.clientHeight;
        // A text for screen readers only has a box of one pixel.
        return element.clientWidth > 1 && (isTooNarrow || isTooLow || hasTextOutside(element));
      })
      .map((element) => element.textContent);
  });

export async function expectHydrated(page: Page) {
  await expect(async () => {
    const hydrated = await page
      // Next.js keeps the page before this one in the document, hidden.
      .locator('h1:visible')
      .evaluate((heading) => Object.keys(heading).some((key) => key.startsWith('__react')));
    expect(hydrated).toBe(true);
  }).toPass();
}

/**
 * Holds back every script, so the page is what the static HTML and its inline script make of it. Then
 * they arrive one after another, as on a slow network: React starts while some are still missing. A page
 * with many scripts takes long then, so a test that needs only the start can leave out the gap.
 */
export async function holdBackScripts(page: Page, gapMs = 60) {
  const { promise: scriptsAllowed, resolve: allowScripts } = Promise.withResolvers<void>();
  let count = 0;
  await page.route('**/*.js*', async (route) => {
    count += 1;
    const position = count;
    await scriptsAllowed;
    await new Promise((resolve) => setTimeout(resolve, position * gapMs));
    await route.continue();
  });
  return allowScripts;
}

/**
 * Serves the page as in a sandboxed frame, where every access to a cookie, to the storage or to a
 * service worker throws. All of its files come from here, because Chromium lets such a page load nothing from the address of this computer.
 */
export async function refuseStorage(page: Page) {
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
