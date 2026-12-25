import type { Locale } from '@gaffyard/contracts/locale';

interface LocaleSettings {
  /** The `lang` of the page. */
  readonly lang: string;
  readonly dir: 'ltr' | 'rtl';
  /**
   * The BCP 47 tag that everything formatted gets: messages, numbers, money, dates and the strings of
   * Astryx. It names the digits, because the ones that `Intl` takes for plain `ar` depend on the
   * version of its data, and the server and the browser each have their own (DEC-40).
   */
  readonly format: string;
}

/** The locales of the product, by the segment they have in the URL. */
export const locales = {
  en: { lang: 'en', dir: 'ltr', format: 'en-u-nu-latn' },
  ar: { lang: 'ar', dir: 'rtl', format: 'ar-u-nu-latn' },
} as const satisfies Record<Locale, LocaleSettings>;

export function isLocale(value: string): value is Locale {
  return Object.hasOwn(locales, value);
}
