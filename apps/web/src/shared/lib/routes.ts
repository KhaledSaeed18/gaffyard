import type { Locale } from '@gaffyard/contracts/locale';

/**
 * Every page of the app, without its locale. A page with a parameter adds a form such as
 * `/orders/${string}`.
 */
export type PagePath = '/';

/** The single source of internal paths (rule A10, DEC-26). */
export const routes = {
  home: '/',
} as const satisfies Record<string, PagePath>;

/** The public path of a page in one locale. It has no tenant, which is only in the host. */
export function localePath(locale: Locale, page: PagePath): string {
  return page === '/' ? `/${locale}` : `/${locale}${page}`;
}
