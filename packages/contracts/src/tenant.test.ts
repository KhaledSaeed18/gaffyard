import { describe, expect, expectTypeOf, it } from 'vitest';
import { type Tenant, type TenantId, tenantSchema } from './tenant.ts';

const tenant = {
  id: 'ten_01',
  slug: 'northlight',
  name: 'Northlight',
  hosts: ['northlight.gaffyard.example'],
  locales: ['en', 'ar'],
  defaultLocale: 'en',
  timeZone: 'America/Los_Angeles',
  currency: 'USD',
  theme: { preset: 'gaffyard', accent: '#1d4ed8', defaultMode: 'system' },
};
const accepts = (change: object) => tenantSchema.safeParse({ ...tenant, ...change }).success;

describe('tenantSchema', () => {
  it('accepts a complete tenant', () => {
    expect(tenantSchema.parse(tenant)).toEqual(tenant);
  });

  it.each(Object.keys(tenant))('requires %s', (field) => {
    expect(accepts({ [field]: undefined })).toBe(false);
  });

  it.each(['a', 'north-light', '4k-house', 'a'.repeat(63)])('accepts the slug %j', (slug) => {
    expect(accepts({ slug })).toBe(true);
  });

  it.each(['', 'North', 'a.b', 'a/b', '-a', 'a-', 'a_b', 'a\n', 'a'.repeat(64)])(
    'rejects the slug %j, which is no DNS label',
    (slug) => {
      expect(accepts({ slug })).toBe(false);
    },
  );

  it.each(['api', 'www', '_next'])('rejects the reserved slug %j', (slug) => {
    expect(accepts({ slug })).toBe(false);
  });

  it.each(['en', 'ar'])('accepts the slug %j, which no public path contains', (slug) => {
    expect(accepts({ slug })).toBe(true);
  });

  it.each([
    ['no host', []],
    ['a port', ['a.example:443']],
    ['upper case', ['A.example']],
    ['a single label', ['localhost']],
    ['a scheme', ['https://a.example']],
    ['a wildcard', ['*.a.example']],
  ])('rejects %s in hosts', (_name, hosts) => {
    expect(accepts({ hosts })).toBe(false);
  });

  it.each([
    ['a named colour', { accent: 'red' }],
    ['a short colour', { accent: '#fff' }],
    ['text after the colour', { accent: '#1d4ed8;}' }],
    ['an unknown preset', { preset: 'ocean' }],
    ['the preset without a light version', { preset: 'gothic' }],
    ['an unknown mode', { defaultMode: 'dim' }],
  ])('rejects %s in the theme', (_name, change) => {
    expect(accepts({ theme: { ...tenant.theme, ...change } })).toBe(false);
  });

  it.each([
    ['no locale', { locales: [] }],
    ['a locale of another product', { locales: ['en', 'fr'] }],
    ['a locale twice', { locales: ['en', 'en'] }],
    ['a default locale that is not offered', { locales: ['ar'] }],
  ])('rejects %s', (_name, change) => {
    expect(accepts(change)).toBe(false);
  });

  it.each(['Asia/Dubai', 'America/Argentina/Buenos_Aires', 'Etc/GMT+4'])(
    'accepts the time zone %j',
    (timeZone) => {
      expect(accepts({ timeZone })).toBe(true);
    },
  );

  it.each(['', '+04:00', 'GST', 'Dubai', 'asia/dubai', 'Asia/Atlantis'])(
    'rejects the time zone %j',
    (timeZone) => {
      expect(accepts({ timeZone })).toBe(false);
    },
  );

  it('is read-only and has a branded id', () => {
    expectTypeOf<Tenant['id']>().toEqualTypeOf<TenantId>();
    expectTypeOf<Tenant['hosts']>().toEqualTypeOf<readonly string[]>();
    expectTypeOf<Tenant['locales']>().toEqualTypeOf<readonly ('en' | 'ar')[]>();
  });
});
