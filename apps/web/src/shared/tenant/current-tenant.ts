import type { Tenant } from '@gaffyard/contracts/tenant';
import { notFound } from 'next/navigation';
import { locale, tenant } from 'next/root-params';
import { type AppLocale, isAppLocale } from '@/shared/i18n/locales';
import { findTenant } from './tenants.server';

/** The tenant and the locale of the page being rendered. A URL that names an unknown one is a 404. */
export async function currentSite(): Promise<{ tenant: Tenant; locale: AppLocale }> {
  const [slug, localeSegment] = [await tenant(), await locale()];
  const record = findTenant(slug);
  if (!(record && isAppLocale(localeSegment))) {
    notFound();
  }
  return { tenant: record, locale: localeSegment };
}
