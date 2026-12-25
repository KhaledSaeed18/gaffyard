import type { Locale } from '@gaffyard/contracts/locale';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { notFound } from 'next/navigation';
import { locale, tenant } from 'next/root-params';
import { isLocale } from '@/shared/i18n/locales';
import { findTenant } from './tenants.server';

/**
 * The tenant and the locale of the page being rendered. An unknown tenant, or a locale that the tenant
 * does not offer, is a 404.
 */
export async function currentSite(): Promise<{ tenant: Tenant; locale: Locale }> {
  const [slug, segment] = [await tenant(), await locale()];
  const record = findTenant(slug);
  if (!(record && isLocale(segment) && record.locales.includes(segment))) {
    notFound();
  }
  return { tenant: record, locale: segment };
}
