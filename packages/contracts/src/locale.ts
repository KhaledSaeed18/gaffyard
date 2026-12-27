import './zod-setup.ts';
import { z } from 'zod';

/** The locales of the product (decision Y3). Each tenant offers some of them. */
export const localeSchema = z.enum(['en', 'ar']);

export type Locale = z.infer<typeof localeSchema>;
