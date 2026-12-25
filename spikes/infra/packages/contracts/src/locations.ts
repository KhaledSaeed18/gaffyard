import { z } from 'zod';

const locationIdSchema = z
  .string()
  .regex(/^loc_[0-9a-z]+$/)
  .brand<'LocationId'>();

export const locationSchema = z.object({
  id: locationIdSchema,
  name: z.string(),
  code: z.string(),
  dailyRate: z.object({ amount: z.number().int(), currency: z.string().length(3) }),
  version: z.number().int().positive(),
});
export type Location = z.infer<typeof locationSchema>;

export const createLocationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter at least 2 characters')
    .max(60, 'Use 60 characters or fewer'),
  code: z.string().regex(/^[A-Z]{3}$/, 'Use three capital letters, for example CAI'),
});
export type CreateLocation = z.infer<typeof createLocationSchema>;

export const locationSorts = ['name', '-name'] as const;

export const listLocationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(5),
  sort: z.enum(locationSorts).default('name'),
  cursor: z.string().optional(),
});
export type ListLocationsQuery = z.infer<typeof listLocationsQuerySchema>;

export const locationPageSchema = z.object({
  items: z.array(locationSchema),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
});
export type LocationPage = z.infer<typeof locationPageSchema>;
