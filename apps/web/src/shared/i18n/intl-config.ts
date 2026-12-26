import 'server-only';
import type { Locale } from '@gaffyard/contracts/locale';
import type { Locale as FormatLocale, Formats, IntlError } from 'next-intl';
import { locales } from './locales';
import { ar } from './messages/ar';
import type { Catalogue } from './messages/catalogue';
import { en } from './messages/en';

/** The formats of the product, by the name that messages and components use. */
const formats = {
  dateTime: {
    // Not `dateStyle`: messages have a format `long` of their own, and it is merged with this one.
    long: { year: 'numeric', month: 'long', day: 'numeric' },
    /** A time of day, such as an opening time. */
    clock: { hour: 'numeric', minute: '2-digit' },
  },
} as const satisfies Formats;

const catalogues = { en, ar } as const satisfies Record<Locale, Catalogue>;

declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof locales)[Locale]['format'];
    // All languages at once, so that a call has to pass the arguments that any of them needs.
    Messages: (typeof catalogues)[Locale];
    Formats: typeof formats;
  }
}

/**
 * All that messages and formatters depend on. For the server only, because it has every catalogue
 * (DEC-39). Nothing comes from the machine: the locale has the
 * digits, and the time zone is that of the tenant, wherever the server or the visitor is.
 */
export function intlConfig(locale: Locale, timeZone: string) {
  const format: FormatLocale = locales[locale].format;
  return {
    locale: format,
    timeZone,
    formats,
    messages: catalogues[locale],
    // next-intl would log the problem and show the key of the message to visitors.
    onError(error: IntlError): never {
      throw error;
    },
  };
}
