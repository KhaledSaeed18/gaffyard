import 'server-only';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { cacheLife } from 'next/cache';
import { serverEnv } from '@/env.server';
import { createTenantTheme, slugOfFileName } from './tenant-theme';
import { findTenant } from './tenants';

/** Generated on the first request for a tenant, or at build time for one whose pages are prerendered. */
export async function tenantTheme({ slug, theme }: Tenant) {
  'use cache';
  cacheLife('max');
  const { accent, preset } = theme;
  return createTenantTheme({ slug, accent, preset, astryxVersion: serverEnv.ASTRYX_VERSION });
}

/**
 * The CSS behind a file name. Only the current name of a known tenant has any, so nobody can fill a
 * cache with colours of their own.
 */
export async function tenantCssByFileName(fileName: string): Promise<string | undefined> {
  const tenant = findTenant(slugOfFileName(fileName) ?? '');
  const current = tenant && (await tenantTheme(tenant));
  return current?.fileName === fileName ? current.css : undefined;
}
