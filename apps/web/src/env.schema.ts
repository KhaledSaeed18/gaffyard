import '@gaffyard/contracts/zod-setup';
import { tenants } from '@gaffyard/mock-api/tenants';
import { z } from 'zod';

const serverEnvSchema = z.object({
  /** Public origin of this deployment. The browser gets it as `NEXT_PUBLIC_SITE_URL`. */
  SITE_URL: z.url({
    protocol: /^https?$/,
    error:
      'Set NEXT_PUBLIC_SITE_URL to the public http(s) origin of this deployment. Only development has a default.',
  }),
  /** The tenant of every host that belongs to none, such as a preview URL (DEC-21). */
  DEFAULT_TENANT: z.string().transform((slug, context) => {
    const tenant = tenants.find((candidate) => candidate.slug === slug);
    if (!tenant) {
      context.addIssue(
        `Set DEFAULT_TENANT to the slug of a tenant; there is none called "${slug}". Only development has a default.`,
      );
      return z.NEVER;
    }
    return tenant;
  }),
  /**
   * Where the mock API runs (DEC-23). The browser gets it as `NEXT_PUBLIC_MOCK_API_HOST`. There is one
   * host in a build and no way from one to the other while it runs.
   */
  MOCK_API_HOST: z.enum(['service-worker', 'route-handler'], {
    error: 'Set NEXT_PUBLIC_MOCK_API_HOST to "service-worker", the default, or to "route-handler".',
  }),
});

type Source = Readonly<Record<string, string | undefined>>;

/** On Vercel the origin is known: the production domain, or the URL of the preview. */
function knownSiteUrl(source: Source): string | undefined {
  if (source.NODE_ENV !== 'production') {
    return 'http://localhost:3300';
  }
  const host =
    source.VERCEL_ENV === 'production'
      ? source.VERCEL_PROJECT_PRODUCTION_URL
      : source.VERCEL_BRANCH_URL || source.VERCEL_URL;
  return host && `https://${host}`;
}

/**
 * Apart from `env.server.ts`, which only server code can import, because `next.config.ts` runs before
 * there is a server: an invalid value stops `next dev`, `next build` and `next start`.
 */
export function parseServerEnv(source: Source) {
  const developmentTenant = source.NODE_ENV === 'production' ? '' : 'northlight';
  const env = serverEnvSchema.parse({
    SITE_URL: source.NEXT_PUBLIC_SITE_URL || knownSiteUrl(source),
    DEFAULT_TENANT: source.DEFAULT_TENANT || developmentTenant,
    MOCK_API_HOST: source.NEXT_PUBLIC_MOCK_API_HOST || 'service-worker',
  });
  if (env.MOCK_API_HOST === 'route-handler' && source.VERCEL_ENV) {
    throw new Error(
      'NEXT_PUBLIC_MOCK_API_HOST is "route-handler" on Vercel. That host has no session and is writable by anyone, so it is for checks on one computer only. Use "service-worker".',
    );
  }
  return env;
}
