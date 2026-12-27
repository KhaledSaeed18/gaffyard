import { describe, expect, it } from 'vitest';
import { addressAfterSignIn } from './return-to';

const asking = (page: string) => `?${new URLSearchParams({ returnTo: page })}`;
const forStaff = (page: string) => addressAfterSignIn(asking(page), 'en', 'staff');

it('goes to the page that was asked for, with its query, in the language of the sign-in page', () => {
  const search = asking('/admin/locations?q=a%26b&sort=-name');
  expect(addressAfterSignIn(search, 'en', 'staff')).toBe('/en/admin/locations?q=a%26b&sort=-name');
  expect(addressAfterSignIn(search, 'ar', 'staff')).toBe('/ar/admin/locations?q=a%26b&sort=-name');
  expect(forStaff('/ops')).toBe('/en/ops');
  expect(forStaff('/ops#today')).toBe('/en/ops');
  expect(addressAfterSignIn(asking('/account'), 'en', 'customer')).toBe('/en/account');
});

it('goes to the start page of the user when no page was asked for', () => {
  expect(addressAfterSignIn('', 'en', 'staff')).toBe('/en/admin');
  expect(addressAfterSignIn('', 'ar', 'customer')).toBe('/ar/account');
});

it('goes to the first page when there are two', () => {
  const search = '?returnTo=/ops&returnTo=/admin/locations';
  expect(addressAfterSignIn(search, 'en', 'staff')).toBe('/en/ops');
});

it('goes to the start page when the server could not read the path', () => {
  expect(forStaff('/admin/%zz')).toBe('/en/admin');
  expect(forStaff('/ops/%ff')).toBe('/en/admin');
});

it('goes to the start page when the page is in no area of the user', () => {
  expect(addressAfterSignIn(asking('/admin/locations'), 'en', 'customer')).toBe('/en/account');
  expect(forStaff('/account')).toBe('/en/admin');
  expect(forStaff('/')).toBe('/en/admin');
  expect(forStaff('/sign-in?returnTo=/ops')).toBe('/en/admin');
  expect(forStaff('/administrator')).toBe('/en/admin');
});

describe('a link that was made to lead somewhere else', () => {
  it.each([
    'https://evil.example/admin',
    '//evil.example/admin',
    '/\\evil.example/admin',
    '\\/evil.example/admin',
    '/admin\\..\\..\\evil.example',
    '/\t/evil.example/admin',
    '\n//evil.example/admin',
    '/admin\u0000',
    'javascript:alert(1)',
    'admin',
    '@evil.example/admin',
    '/..//evil.example/admin',
    '/%2e%2e//evil.example/admin',
    '/admin/../../../evil.example/admin',
    '/../ar/admin',
    '/../enx/admin',
    '/admin/../account',
    ' /admin',
    // The parser would make `/ops` of these. No link of ours has such characters.
    '/o\tps',
    '\\ops',
    '/ops\\',
  ])('is ignored: %j', (page) => {
    expect(forStaff(page)).toBe('/en/admin');
  });

  // `/admin//x` is an odd page of this site and no other one.
  it.each(['/admin//evil.example', '/admin/@evil.example', '/admin?next=//evil.example'])(
    'stays in this site: %j',
    (page) => {
      const address = new URL(forStaff(page), 'https://rental.example/en/sign-in');
      expect(address.origin).toBe('https://rental.example');
      expect(address.pathname).toMatch(/^\/en\/admin/);
    },
  );
});
