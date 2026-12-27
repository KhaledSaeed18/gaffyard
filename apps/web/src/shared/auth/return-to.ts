import type { Locale } from '@gaffyard/contracts/locale';
import type { UserKind } from '@gaffyard/contracts/session';
import { isDecodable } from '@/shared/lib/is-decodable';
import { addressIn } from '@/shared/lib/routes';
import { areaOf } from '@/shared/shell/areas';
import { isAreaOf, startPages } from './page-access';

/**
 * The page that a visitor asked for before signing in, in the query of the sign-in page. It has no
 * locale, such as `/admin/locations?q=x`, so it stays right when the language is changed there.
 */
const returnTo = 'returnTo';

/** Only for the parser. No page of any site has it. */
const anyOrigin = 'http://site.invalid';

/**
 * Where to go after signing in: the page in `search`, the query of the sign-in page, or the start page
 * of the user. Anyone can make a link with any query, so this is the only place that reads it, and it
 * lets through nothing but a page of this site, in this language, in an area of this user.
 */
export function addressAfterSignIn(search: string, locale: Locale, kind: UserKind): string {
  const asked = new URLSearchParams(search).get(returnTo) ?? '';
  const start = addressIn(locale, startPages[kind], '');
  // One slash at the start. A browser takes `//host` and `/\host` for another site, and leaves out
  // control characters before it looks.
  if (!/^\/(?![/\\])[^\\\p{Cc}]*$/u.test(asked)) {
    return start;
  }
  const { origin, pathname, search: query } = new URL(`/${locale}${asked}`, anyOrigin);
  // The parser has resolved every `..` by now, also one that is written as `%2e%2e`.
  const isInSite = origin === anyOrigin && pathname.startsWith(`/${locale}/`);
  const page = pathname.slice(locale.length + 1);
  const isAllowed = isInSite && isDecodable(pathname) && isAreaOf(kind, areaOf(page));
  return isAllowed ? `${pathname}${query}` : start;
}
