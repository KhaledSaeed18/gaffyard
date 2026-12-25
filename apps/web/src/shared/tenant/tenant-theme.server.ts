import 'server-only';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { cacheLife } from 'next/cache';
import { createTenantTheme, slugOfFileName } from './tenant-theme';
import { findTenant } from './tenants.server';

/** Remembered for each tenant, by the build and by each server. */
export async function tenantTheme({ slug, theme }: Tenant) {
  'use cache';
  cacheLife('max');
  const { accent, preset } = theme;
  return createTenantTheme({ slug, accent, preset });
}

/** The current stylesheet of the tenant in a file name, whose hash may be an old one. */
export async function currentTenantCss(
  requestedFile: string,
): Promise<{ readonly fileName: string; readonly css: string } | undefined> {
  const tenant = findTenant(slugOfFileName(requestedFile) ?? '');
  return tenant && (await tenantTheme(tenant));
}
