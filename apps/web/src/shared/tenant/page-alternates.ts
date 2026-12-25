import type { Locale } from '@gaffyard/contracts/locale';
import type { Tenant } from '@gaffyard/contracts/tenant';
import type { Metadata } from 'next';
import { locales } from '@/shared/i18n/locales';
import { localePath, type PagePath } from '@/shared/lib/routes';

/**
 * Tells search engines the one address of a page, because a tenant can have several hosts, and the same
 * page in every language that the tenant offers. `x-default` is for visitors with another language. Next.js puts `metadataBase` in front.
 */
export function pageAlternates(
  { locales: offered, defaultLocale }: Pick<Tenant, 'locales' | 'defaultLocale'>,
  current: Locale,
  page: PagePath,
): NonNullable<Metadata['alternates']> {
  return {
    canonical: localePath(current, page),
    languages: {
      ...Object.fromEntries(
        offered.map((locale) => [locales[locale].lang, localePath(locale, page)]),
      ),
      'x-default': localePath(defaultLocale, page),
    },
  };
}
