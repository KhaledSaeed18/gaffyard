import type { Tenant } from '@gaffyard/contracts/tenant';

/**
 * The public origin of a tenant, for absolute URLs in metadata: its primary host, with the protocol
 * and the port of this deployment. One origin for all would put the links of one tenant on the site
 * of another.
 */
export function tenantSiteUrl({ hosts }: Pick<Tenant, 'hosts'>, siteUrl: string): URL {
  const url = new URL('/', siteUrl);
  const [primaryHost = url.hostname] = hosts;
  url.hostname = primaryHost;
  return url;
}
