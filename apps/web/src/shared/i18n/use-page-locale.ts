'use client';

import type { Locale } from '@gaffyard/contracts/locale';
import { useLocale } from 'next-intl';
import { isLocale, locales } from './locales';

/** The locale in the path of the page, for links. `useLocale` has the tag for formats (DEC-40). */
export function usePageLocale(): Locale {
  const format = useLocale();
  const locale = Object.keys(locales)
    .filter(isLocale)
    .find((candidate) => locales[candidate].format === format);
  if (!locale) {
    throw new Error(`No locale of the app has the format "${format}"`);
  }
  return locale;
}
