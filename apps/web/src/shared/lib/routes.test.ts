import { expect, it } from 'vitest';
import { localePath, routes } from './routes';

it('puts the locale in front of the page, without a slash at the end', () => {
  expect(localePath('en', routes.home)).toBe('/en');
  expect(localePath('ar', routes.home)).toBe('/ar');
});
