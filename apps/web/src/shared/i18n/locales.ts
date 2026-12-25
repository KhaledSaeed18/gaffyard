import type { Locale } from '@gaffyard/contracts/locale';

interface LocaleSettings {
  /** The `lang` of the page, and the locale its numbers and dates are formatted for. */
  readonly lang: string;
  readonly dir: 'ltr' | 'rtl';
}

/** The locales the app can show, by the segment they have in the URL. */
export const locales = {
  en: { lang: 'en', dir: 'ltr' },
} as const satisfies Partial<Record<Locale, LocaleSettings>>;

export type AppLocale = keyof typeof locales;

const fallbackLocale: AppLocale = 'en';

export function isAppLocale(value: string): value is AppLocale {
  return Object.hasOwn(locales, value);
}

/** The locale itself when the app can show it, otherwise the one it falls back to. */
export function appLocale(locale: Locale): AppLocale {
  return isAppLocale(locale) ? locale : fallbackLocale;
}
