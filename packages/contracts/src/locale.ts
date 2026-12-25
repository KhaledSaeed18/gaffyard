import { z } from 'zod';

/** The launch locales of the product (decision Y3). Which of them the app can show is its own matter. */
export const localeSchema = z.enum(['en', 'ar']);

export type Locale = z.infer<typeof localeSchema>;
