import '@gaffyard/contracts/zod-setup';
import { type Tenant, tenantSchema } from '@gaffyard/contracts/tenant';
import { z } from 'zod';

/**
 * The two demo tenants (decision Y4). The server reads them too, to pick the tenant of a host and to
 * generate its stylesheet, so this module must load without a browser.
 */
export const tenants: readonly Tenant[] = z.array(tenantSchema).parse([
  {
    id: 'ten_northlight',
    slug: 'northlight',
    name: 'Northlight Cine Rental',
    hosts: ['northlight.gaffyard.example', 'rentals.northlight.example'],
    // Not Arabic, so that the tests cover a tenant without one of the locales.
    locales: ['en'],
    defaultLocale: 'en',
    timeZone: 'America/Los_Angeles',
    currency: 'USD',
    theme: { preset: 'gaffyard', accent: '#1d4ed8', defaultMode: 'system' },
  },
  {
    id: 'ten_sahra',
    slug: 'sahra',
    name: 'Sahra Studio Rentals',
    hosts: ['sahra.gaffyard.example'],
    locales: ['ar', 'en'],
    defaultLocale: 'ar',
    timeZone: 'Asia/Dubai',
    currency: 'AED',
    // Not the mode of the system, so that the tests cover a tenant with a mode of its own.
    theme: { preset: 'stone', accent: '#0f766e', defaultMode: 'dark' },
  },
]);
