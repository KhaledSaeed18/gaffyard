import type { Locale } from '@gaffyard/contracts/locale';

/**
 * Every page of the app, without its locale. A page with a parameter adds a form such as
 * `/orders/${string}`. A test looks for the `page.tsx` of each entry of `routes`.
 */
export type PagePath = '/' | '/account' | '/ops' | '/admin';

/** The single source of internal paths (rule A10, DEC-26). */
export const routes = {
  home: '/',
  account: '/account',
  ops: '/ops',
  admin: '/admin',
} as const satisfies Record<string, PagePath>;

/** The public path of a page in one locale. It has no tenant, which is only in the host. */
export function localePath(locale: Locale, page: PagePath): string {
  return addressIn(locale, page, '');
}

/** The address of any page, also an unknown one, in a locale. `query` has no question mark. */
export function addressIn(locale: Locale, page: string, query: string): string {
  return `/${locale}${page === '/' ? '' : page}${query && `?${query}`}`;
}

/**
 * The page in what `usePathname` returns. While Next.js prerenders, that is the rewritten path with the
 * tenant, and in the browser the public one. The page is the same in both, so React finds the HTML that
 * it expects. A path with a language that the tenant does not offer is an unknown page as a whole.
 */
export function pagePathOf(pathname: string, tenant: string, locale: string): string {
  const prefix = [`/${tenant}/${locale}`, `/${locale}`].find(
    (start) => pathname === start || pathname.startsWith(`${start}/`),
  );
  return prefix === undefined ? pathname : pathname.slice(prefix.length) || '/';
}
