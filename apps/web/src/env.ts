import { z } from 'zod';

const envSchema = z.object({
  /** Public origin of this deployment, used for absolute URLs in page metadata. */
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:3300'),
});

/** Imported by `next.config.ts`, so an invalid value stops `next dev`, `next build` and `next start`. */
export const env = envSchema.parse({
  // Next.js inlines public variables only where they are written out in full.
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
});
