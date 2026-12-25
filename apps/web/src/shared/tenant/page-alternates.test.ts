import { expect, it } from 'vitest';
import { routes } from '@/shared/lib/routes';
import { pageAlternates } from './page-alternates';

it('names the page itself and the same page in every language of the tenant', () => {
  expect(pageAlternates(['ar', 'en'], 'en', routes.home)).toEqual({
    canonical: '/en',
    languages: { ar: '/ar', en: '/en' },
  });
});

it('names no languages for a tenant that has only one', () => {
  expect(pageAlternates(['en'], 'en', routes.home)).toEqual({ canonical: '/en' });
});
