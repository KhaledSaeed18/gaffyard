import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

const unset = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_SITE_URL: undefined,
  VERCEL_ENV: undefined,
  VERCEL_PROJECT_PRODUCTION_URL: undefined,
  VERCEL_BRANCH_URL: undefined,
  VERCEL_URL: undefined,
};
const siteUrl = (change: Partial<Record<keyof typeof unset, string | undefined>>) =>
  parseEnv({ ...unset, ...change }).NEXT_PUBLIC_SITE_URL;

describe('NEXT_PUBLIC_SITE_URL', () => {
  it('has a default in development', () => {
    expect(siteUrl({ NODE_ENV: 'development' })).toBe('http://localhost:3300');
  });

  it.each([undefined, ''])('is required in production, so %j fails', (value) => {
    expect(() => parseEnv({ ...unset, NEXT_PUBLIC_SITE_URL: value })).toThrow(
      'Set NEXT_PUBLIC_SITE_URL',
    );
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
