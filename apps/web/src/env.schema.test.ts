import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './env.schema';

const production = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_SITE_URL: 'https://gaffyard.example',
  DEFAULT_TENANT: 'northlight',
};

describe('SITE_URL', () => {
  const siteUrl = (change: Record<string, string | undefined>) =>
    parseServerEnv({ ...production, NEXT_PUBLIC_SITE_URL: undefined, ...change }).SITE_URL;

  it('has a default in development', () => {
    expect(siteUrl({ NODE_ENV: 'development' })).toBe('http://localhost:3300');
  });

  it.each([undefined, ''])('is required in production, so %j fails', (value) => {
    expect(() => siteUrl({ NEXT_PUBLIC_SITE_URL: value })).toThrow('Set NEXT_PUBLIC_SITE_URL');
  });

  it.each(['gaffyard.example', 'ftp://gaffyard.example', 'javascript:alert(1)'])(
    'rejects %j, in development too',
    (value) => {
      expect(() => siteUrl({ NEXT_PUBLIC_SITE_URL: value })).toThrow();
      expect(() => siteUrl({ NODE_ENV: 'development', NEXT_PUBLIC_SITE_URL: value })).toThrow();
    },
  );

  it('comes from Vercel when it is not set', () => {
    const vercel = {
      VERCEL_PROJECT_PRODUCTION_URL: 'gaffyard.example',
      VERCEL_BRANCH_URL: 'gaffyard-git-x.vercel.app',
      VERCEL_URL: 'gaffyard-abc.vercel.app',
    };
    expect(siteUrl({ ...vercel, VERCEL_ENV: 'production' })).toBe('https://gaffyard.example');
    expect(siteUrl({ ...vercel, VERCEL_ENV: 'preview' })).toBe('https://gaffyard-git-x.vercel.app');
  });

  it.each([undefined, ''])('comes from VERCEL_URL when the branch URL is %j', (branchUrl) => {
    const preview = { VERCEL_ENV: 'preview', VERCEL_URL: 'gaffyard-abc.vercel.app' };
    expect(siteUrl({ ...preview, VERCEL_BRANCH_URL: branchUrl })).toBe(
      'https://gaffyard-abc.vercel.app',
    );
  });

  it('wins over the values from Vercel', () => {
    const own = 'https://own.example';
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: own, VERCEL_URL: 'x.vercel.app' })).toBe(own);
  });
});

describe('DEFAULT_TENANT', () => {
  const defaultTenant = (change: Record<string, string | undefined>) =>
    parseServerEnv({ ...production, ...change }).DEFAULT_TENANT;

  it('is the tenant with that slug', () => {
    expect(defaultTenant({ DEFAULT_TENANT: 'sahra' })).toMatchObject({ slug: 'sahra' });
  });

  it('has a default in development', () => {
    const development = { NODE_ENV: 'development', DEFAULT_TENANT: undefined };
    expect(defaultTenant(development)).toMatchObject({ slug: 'northlight' });
  });

  it.each([undefined, '', 'nobody', 'Sahra'])('fails in production for %j', (value) => {
    expect(() => defaultTenant({ DEFAULT_TENANT: value })).toThrow('Set DEFAULT_TENANT');
  });

  it('fails for an unknown tenant in development too', () => {
    expect(() => defaultTenant({ NODE_ENV: 'development', DEFAULT_TENANT: 'nobody' })).toThrow(
      'Set DEFAULT_TENANT',
    );
  });
});

describe('MOCK_API_HOST', () => {
  const host = (value: string | undefined) =>
    parseServerEnv({ ...production, NEXT_PUBLIC_MOCK_API_HOST: value }).MOCK_API_HOST;

  it.each([undefined, ''])('is the service worker when it is %j', (value) => {
    expect(host(value)).toBe('service-worker');
  });

  it('can be the route handler', () => {
    expect(host('route-handler')).toBe('route-handler');
  });

  it.each(['production', 'preview', 'development'])(
    'cannot be the route handler on Vercel, in the environment %s',
    (environment) => {
      const vercel = { ...production, VERCEL_ENV: environment, VERCEL_URL: 'x.vercel.app' };
      expect(() =>
        parseServerEnv({ ...vercel, NEXT_PUBLIC_MOCK_API_HOST: 'route-handler' }),
      ).toThrow('has no session and is writable by anyone');
      expect(parseServerEnv(vercel).MOCK_API_HOST).toBe('service-worker');
    },
  );

  it.each(['none', 'Route-Handler'])('fails for %j', (value) => {
    expect(() => host(value)).toThrow('Set NEXT_PUBLIC_MOCK_API_HOST');
  });
});
