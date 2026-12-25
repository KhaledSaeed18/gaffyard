import { describe, expect, it, vi } from 'vitest';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
const { findTenant, tenantForHost, tenants } = await import('./tenants.server');

const [northlight, sahra] = tenants;
if (!(northlight && sahra)) {
  throw new Error('The seed has fewer than two tenants');
}

describe('tenantForHost', () => {
  it.each([
    'sahra.gaffyard.example',
    'sahra.gaffyard.example:3300',
    'Sahra.GAFFYARD.example',
    'sahra.gaffyard.example.',
    'sahra.gaffyard.example.:443',
    'sahra.localhost',
    'sahra.localhost:3300',
  ])('knows %s', (host) => {
    expect(tenantForHost(host, northlight)).toBe(sahra);
  });

  it('knows every host of a tenant', () => {
    for (const host of northlight.hosts) {
      expect(tenantForHost(host, sahra)).toBe(northlight);
    }
  });

  it.each([
    null,
    '',
    'localhost:3300',
    'gaffyard-abc.vercel.app',
    '127.0.0.1:3300',
    '[::1]:3300',
    'sahra',
    'x.sahra.gaffyard.example',
    'sahra.gaffyard.example.evil.example',
    'sahra.gaffyard.example:3300:1',
    '__proto__',
  ])('gives the default tenant for %j', (host) => {
    expect(tenantForHost(host, northlight)).toBe(northlight);
  });
});

describe('findTenant', () => {
  it('finds a tenant by its exact slug', () => {
    expect(findTenant('sahra')).toBe(sahra);
    expect(findTenant('SAHRA')).toBeUndefined();
    expect(findTenant('api')).toBeUndefined();
  });
});
