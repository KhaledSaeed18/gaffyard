import { expect, it, vi } from 'vitest';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
// Outside a server component, next-intl has only a function that throws.
vi.mock('next-intl/server', () => ({ getRequestConfig: (create: unknown) => create }));
vi.mock('@/shared/tenant/current-tenant', () => ({
  currentSite: async () => ({ tenant: { timeZone: 'Asia/Dubai' }, locale: 'ar' }),
}));
const { default: requestConfig } = await import('./request');

const requestLocale = Promise.resolve(undefined);

it.each([{}, { locale: 'ar-u-nu-latn' }] as const)(
  'gives the language and the time zone of the page when a call names %j',
  async (named) => {
    expect(await requestConfig({ ...named, requestLocale })).toMatchObject({
      locale: 'ar-u-nu-latn',
      timeZone: 'Asia/Dubai',
    });
  },
);

it('fails when a call names another language than that of the page', async () => {
  await expect(requestConfig({ locale: 'en-u-nu-latn', requestLocale })).rejects.toThrow(
    'The page is in "ar-u-nu-latn", not in "en-u-nu-latn"',
  );
});
