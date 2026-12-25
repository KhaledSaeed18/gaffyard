import 'server-only';
import { getRequestConfig } from 'next-intl/server';
import { currentSite } from '@/shared/tenant/current-tenant';
import { intlConfig } from './intl-config';

/**
 * What `getTranslations` and `getFormatter` use, for the tenant and the locale of the page. next-intl
 * would read the locale from a header of its middleware, which would render every page on request
 * (DEC-38).
 */
export default getRequestConfig(async () => {
  const { tenant, locale } = await currentSite();
  return intlConfig(locale, tenant.timeZone);
});
