import { describe, expect, it } from 'vitest';
import { tenants } from './tenants.ts';

describe('the demo tenants', () => {
  it('are a US house and a Gulf house with their languages, currency and time (decision Y4)', () => {
    expect(
      tenants.map(({ defaultLocale, locales, currency, timeZone }) => ({
        defaultLocale,
        locales,
        currency,
        timeZone,
      })),
    ).toEqual([
      {
        defaultLocale: 'en',
        locales: ['en'],
        currency: 'USD',
        timeZone: 'America/Los_Angeles',
      },
      {
        defaultLocale: 'ar',
        locales: ['ar', 'en'],
        currency: 'AED',
        timeZone: 'Asia/Dubai',
      },
    ]);
  });

  it.each([
    ['id', tenants.map(({ id }) => id)],
    ['slug', tenants.map(({ slug }) => slug)],
    ['host', tenants.flatMap(({ hosts }) => hosts)],
    ['accent', tenants.map(({ theme }) => theme.accent)],
  ])('share no %s', (_name, values) => {
    expect(new Set(values).size).toBe(values.length);
  });

  it('are one that follows the system and one with a mode of its own', () => {
    expect(tenants.map(({ theme }) => theme.defaultMode)).toEqual(['system', 'dark']);
  });

  it('have hosts that nobody can own', () => {
    for (const host of tenants.flatMap(({ hosts }) => hosts)) {
      // `.example` is reserved (RFC 2606).
      expect(host).toMatch(/\.example$/);
    }
  });
});
