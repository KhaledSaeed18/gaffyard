import type { Tenant } from '@gaffyard/contracts/tenant';

/** All that the mock API needs to know of the tenant. The record itself is for the server (DEC-36). */
export type MockTenant = Pick<Tenant, 'id' | 'slug' | 'defaultLocale'>;
