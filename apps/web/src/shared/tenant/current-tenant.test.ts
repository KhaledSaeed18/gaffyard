import { beforeEach, describe, expect, it, vi } from 'vitest';

const params = vi.hoisted(() => ({ tenant: '', locale: '' }));
// Next.js replaces these in a build.
vi.mock('server-only', () => ({}));
vi.mock('next/root-params', () => ({
  tenant: async () => params.tenant,
  locale: async () => params.locale,
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('404');
  },
}));
const { currentSite } = await import('./current-tenant');

describe('currentSite', () => {
  beforeEach(() => {
    Object.assign(params, { tenant: 'sahra', locale: 'ar' });
  });

  it.each([
    ['sahra', 'ar'],
    ['sahra', 'en'],
    ['northlight', 'en'],
  ])('knows %s in %s', async (tenant, locale) => {
    Object.assign(params, { tenant, locale });
    expect(await currentSite()).toMatchObject({ tenant: { slug: tenant }, locale });
  });

  it.each([
    ['a locale that the tenant does not offer', 'northlight', 'ar'],
    ['a locale that the product does not have', 'sahra', 'fr'],
    ['an unknown tenant', 'nobody', 'en'],
  ])('is a 404 for %s', async (_name, tenant, locale) => {
    Object.assign(params, { tenant, locale });
    await expect(currentSite()).rejects.toThrow('404');
  });
});
