import 'server-only';
import { getRequestConfig } from 'next-intl/server';
import { currentSite } from '@/shared/tenant/current-tenant';
import { intlConfig } from './intl-config';
import { locales } from './locales';

/**
 * What `getTranslations` and `getFormatter` use, for the tenant and the locale of the page. next-intl
 * would read the locale from a header of its middleware, which would render every page on request
 * (DEC-38).
 *
 * A call can name a locale, as in `getTranslations({ locale })`. Only that of the page is there, so
 * another one is an error and not a text in the wrong language.
 */
export default getRequestConfig(async ({ locale: requested }) => {
  const { tenant, locale } = await currentSite();
  if (requested !== undefined && requested !== locales[locale].format) {
    throw new Error(`The page is in "${locales[locale].format}", not in "${requested}"`);
  }
  return intlConfig(locale, tenant.timeZone);
});
