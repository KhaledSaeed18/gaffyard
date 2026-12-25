import 'server-only';
import type { Locale } from '@gaffyard/contracts/locale';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { cacheLife } from 'next/cache';
import { createTenantTheme, siteOfFileName } from './tenant-theme';
import { findTenant } from './tenants.server';

/** Remembered for each tenant and locale, by the build and by each server. */
export async function tenantTheme({ slug, theme }: Tenant, locale: Locale) {
  'use cache';
  cacheLife('max');
  const { accent, preset } = theme;
  return createTenantTheme({ slug, accent, preset, locale });
}

/** The current stylesheet of the tenant in a file name, whose hash may be an old one. */
export async function currentTenantCss(
  requestedFile: string,
): Promise<{ readonly fileName: string; readonly css: string } | undefined> {
  const site = siteOfFileName(requestedFile);
  if (!site) {
    return;
  }
  const tenant = findTenant(site.slug);
  return tenant?.locales.includes(site.locale) ? await tenantTheme(tenant, site.locale) : undefined;
}
