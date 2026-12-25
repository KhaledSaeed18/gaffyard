import type { Locale } from '@gaffyard/contracts/locale';
import type { Tenant } from '@gaffyard/contracts/tenant';
import type { Metadata } from 'next';
import { locales } from '@/shared/i18n/locales';
import { localePath, type PagePath } from '@/shared/lib/routes';

/**
 * Tells search engines the one address of a page, because a tenant can have several hosts, and the same
 * page in the other languages that the tenant offers. Next.js puts `metadataBase` in front.
 */
export function pageAlternates(
  offered: Tenant['locales'],
  current: Locale,
  page: PagePath,
): NonNullable<Metadata['alternates']> {
  const canonical = localePath(current, page);
  if (offered.length === 1) {
    return { canonical };
  }
  return {
    canonical,
    languages: Object.fromEntries(
      offered.map((locale) => [locales[locale].lang, localePath(locale, page)]),
    ),
  };
}
