import type { Tenant } from '@gaffyard/contracts/tenant';
import { tenants } from '@gaffyard/mock-api/tenants';

/** The tenant records the server knows. The seed data stands in for them until M8 (DEC-21). */
const tenantBySlug = new Map(tenants.map((tenant) => [tenant.slug, tenant]));

/**
 * `<slug>.localhost` is there for development and for a production build on one's own machine. The
 * name always means the same machine (RFC 6761), so no public host can have it.
 */
const tenantByHost = new Map(
  tenants.flatMap((tenant) =>
    [...tenant.hosts, `${tenant.slug}.localhost`].map((host) => [host, tenant]),
  ),
);

export function findTenant(slug: string): Tenant | undefined {
  return tenantBySlug.get(slug);
}

/** The tenant of a `Host` header, which may have a port, capitals or the final dot of a full name. */
export function tenantForHost(host: string | null, defaultTenant: Tenant): Tenant {
  const name = (host ?? '').toLowerCase().replace(/:\d*$/, '').replace(/\.$/, '');
  return tenantByHost.get(name) ?? defaultTenant;
}
