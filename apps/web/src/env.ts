import { z } from 'zod';

const envSchema = z.object({
  /** Public origin of this deployment, used for absolute URLs in page metadata. */
  NEXT_PUBLIC_SITE_URL: z.url({
    protocol: /^https?$/,
    error:
      'Set NEXT_PUBLIC_SITE_URL to the public http(s) origin of this deployment. Only development has a default.',
  }),
});

type Source = Readonly<
  Record<
    | 'NODE_ENV'
    | 'NEXT_PUBLIC_SITE_URL'
    | 'VERCEL_ENV'
    | 'VERCEL_PROJECT_PRODUCTION_URL'
    | 'VERCEL_BRANCH_URL'
    | 'VERCEL_URL',
    string | undefined
  >
>;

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

export function parseEnv(source: Source) {
  return envSchema.parse({
    NEXT_PUBLIC_SITE_URL: source.NEXT_PUBLIC_SITE_URL || knownSiteUrl(source),
  });
}

/**
 * Imported by `next.config.ts`, so an invalid value stops `next dev`, `next build` and `next start`.
 * For server code only until M0 PR 2 splits it into a public and a server module: the browser does not
 * have the `VERCEL_*` variables.
 */
export const env = parseEnv({
  // Next.js inlines variables only where they are written out in full.
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  VERCEL_BRANCH_URL: process.env.VERCEL_BRANCH_URL,
  VERCEL_URL: process.env.VERCEL_URL,
});
