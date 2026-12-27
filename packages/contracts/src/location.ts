import './zod-setup.ts';
import { z } from 'zod';
import { defineEndpoints, noBody, nothingInUrl } from './endpoint.ts';
import { idSchema } from './id.ts';
import { openingHoursAnswerSchema, openingHoursSchema, weekdaySchema } from './opening-hours.ts';
import { pageQuerySchema, pageSchema } from './pagination.ts';
import { tenantIdSchema } from './tenant.ts';
import { utcTimestampSchema } from './timestamp.ts';

export const locationIdSchema = idSchema('loc', 'LocationId');

export type LocationId = z.infer<typeof locationIdSchema>;

/** For the texts and the attributes of the form, which name the same limits. */
export const locationLimits = {
  name: 80,
  street: 120,
  city: 60,
  region: 60,
  postalCode: 12,
  prepBays: 99,
};

const requiredText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max);

/** What a person fills in. The form and the API check it with this one schema (rule F1). */
export const locationInputSchema = z.object({
  name: requiredText(locationLimits.name),
  /** Written as the house writes it. An empty text is a part that the address does not have. */
  address: z.object({
    street: requiredText(locationLimits.street),
    city: requiredText(locationLimits.city),
    region: optionalText(locationLimits.region),
    postalCode: optionalText(locationLimits.postalCode),
  }),
  openingHours: openingHoursSchema,
  /** Places where a customer tests the equipment before a check-out. */
  prepBays: z.int().min(0).max(locationLimits.prepBays),
});

export type LocationInput = z.infer<typeof locationInputSchema>;

const versionSchema = z.int().positive();

/**
 * A place of the rental house that equipment leaves from and returns to.
 *
 * The shape of an answer, on purpose without the rules of the input: a limit that is lowered later must
 * not make the records unreadable that are older than it (DEC-44).
 */
export const locationSchema = z.object({
  id: locationIdSchema,
  tenantId: tenantIdSchema,
  /** Goes up with every change. An update names the one it is based on. */
  version: versionSchema,
  name: z.string(),
  address: z.object({
    street: z.string(),
    city: z.string(),
    region: z.string(),
    postalCode: z.string(),
  }),
  openingHours: openingHoursAnswerSchema,
  prepBays: z.int(),
  createdAt: utcTimestampSchema,
  updatedAt: utcTimestampSchema,
});

export type Location = z.infer<typeof locationSchema>;

/** A minus sign is the reverse order. */
export const locationSorts = [
  'name',
  '-name',
  'city',
  '-city',
  'prepBays',
  '-prepBays',
  'updatedAt',
  '-updatedAt',
] as const;

export type LocationSort = (typeof locationSorts)[number];

const locationListQuerySchema = pageQuerySchema.extend({
  sort: z.enum(locationSorts).default('name'),
  /** Part of the name or of the city. */
  'filter[search]': z.string().trim().max(locationLimits.name).optional(),
  /** Only the locations that are open on this day of a normal week. */
  'filter[openOn]': weekdaySchema.optional(),
});

export type LocationListQuery = z.infer<typeof locationListQuerySchema>;

const locationPageSchema = pageSchema(locationSchema);

export type LocationPage = z.infer<typeof locationPageSchema>;

const path = '/locations/{locationId}';
const params = z.object({ locationId: locationIdSchema });

export const locationEndpoints = defineEndpoints({
  listLocations: {
    method: 'GET',
    path: '/locations',
    permission: 'location.read',
    params: nothingInUrl,
    query: locationListQuerySchema,
    body: noBody,
    status: 200,
    answer: locationPageSchema,
  },
  getLocation: {
    method: 'GET',
    path,
    permission: 'location.read',
    params,
    query: nothingInUrl,
    body: noBody,
    status: 200,
    answer: locationSchema,
  },
  createLocation: {
    method: 'POST',
    path: '/locations',
    permission: 'location.create',
    params: nothingInUrl,
    query: nothingInUrl,
    body: locationInputSchema,
    status: 201,
    answer: locationSchema,
  },
  /** Replaces everything a person can fill in. */
  updateLocation: {
    method: 'PUT',
    path,
    permission: 'location.update',
    params,
    query: nothingInUrl,
    body: locationInputSchema.extend({ version: versionSchema }),
    status: 200,
    answer: locationSchema,
  },
  deleteLocation: {
    method: 'DELETE',
    path,
    permission: 'location.delete',
    params,
    query: z.object({
      version: z
        .string()
        .regex(/^[0-9]+$/)
        .transform(Number)
        .pipe(versionSchema),
    }),
    body: noBody,
    status: 204,
    answer: noBody,
  },
});
