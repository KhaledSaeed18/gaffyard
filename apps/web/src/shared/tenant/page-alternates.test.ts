import { expect, it } from 'vitest';
import { routes } from '@/shared/lib/routes';
import { pageAlternates } from './page-alternates';

it('names the page itself, the page in every language of the tenant, and its default', () => {
  const tenant = { locales: ['ar', 'en'], defaultLocale: 'ar' } as const;
  expect(pageAlternates(tenant, 'en', routes.home)).toEqual({
    canonical: '/en',
    languages: { ar: '/ar', en: '/en', 'x-default': '/ar' },
  });
});

it('names no language that the tenant does not offer', () => {
  const tenant = { locales: ['en'], defaultLocale: 'en' } as const;
  expect(pageAlternates(tenant, 'en', routes.home)).toEqual({
    canonical: '/en',
    languages: { en: '/en', 'x-default': '/en' },
  });
});
