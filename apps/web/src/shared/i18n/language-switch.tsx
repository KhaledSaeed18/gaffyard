import { Link } from '@astryxdesign/core/Link';
import { HStack } from '@astryxdesign/core/Stack';
import type { Locale } from '@gaffyard/contracts/locale';
import { getTranslations } from 'next-intl/server';
import { localePath, type PagePath } from '@/shared/lib/routes';
import { locales } from './locales';

interface LanguageSwitchProps {
  /** The page it is on. The links lead to the same page. */
  readonly page: PagePath;
  readonly current: Locale;
  readonly offered: readonly Locale[];
}

/** Links to the page in the other languages of the tenant. Nothing when there is no other. */
export async function LanguageSwitch({ page, current, offered }: LanguageSwitchProps) {
  const others = offered.filter((locale) => locale !== current);
  if (others.length === 0) {
    return null;
  }
  const t = await getTranslations('language');
  return (
    <HStack gap={3} role="group" aria-label={t('label')}>
      {others.map((locale) => (
        <Link key={locale} href={localePath(locale, page)}>
          {/* Tells a screen reader which voice to use. Astryx's components take no `lang`. */}
          <bdi lang={locales[locale].lang}>{locales[locale].name}</bdi>
        </Link>
      ))}
    </HStack>
  );
}
