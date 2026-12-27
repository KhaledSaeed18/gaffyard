import '@gaffyard/contracts/zod-setup';
import { z } from 'zod';

const publicEnvSchema = z.object({
  /** Public origin of this deployment. Absolute URLs in metadata have its protocol and port. */
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }),
});

/**
 * What the browser may know. `next.config.ts` fills in a value that is derived from the platform, so
 * it is the same in the browser and on the server. Anything secret or only known to the server
 * belongs in `env.server.ts`.
 */
export const env = publicEnvSchema.parse({
  // Next.js inlines variables only where they are written out in full.
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
});
