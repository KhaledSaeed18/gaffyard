import { z } from 'zod';
import { currencySchema } from './currency.ts';
import { idSchema } from './id.ts';
import { localeSchema } from './locale.ts';

const tenantIdSchema = idSchema('ten', 'TenantId');

export type TenantId = z.infer<typeof tenantIdSchema>;

/** One lower-case DNS label, because `<slug>.<domain>` is a host of the tenant. */
const dnsLabel = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const tenantSlugSchema = z.string().regex(new RegExp(`^${dnsLabel}$`));

/** A host name as `Host` carries it, in lower case and without a port. */
const hostSchema = z
  .string()
  .max(253)
  .regex(new RegExp(`^${dnsLabel}(?:\\.${dnsLabel})+$`));

/** The looks a tenant starts from: the product's own theme and Astryx's seven stock themes. */
export const themePresetSchema = z.enum([
  'gaffyard',
  'neutral',
  'stone',
  'matcha',
  'butter',
  'chocolate',
  'gothic',
  'y2k',
]);

export type ThemePreset = z.infer<typeof themePresetSchema>;

export const colorModeSchema = z.enum(['light', 'dark', 'system']);

export type ColorMode = z.infer<typeof colorModeSchema>;

const tenantThemeSchema = z
  .object({
    preset: themePresetSchema,
    /** Brand colour. The lighter and darker shades are generated from it. */
    accent: z.string().regex(/^#[0-9a-f]{6}$/),
    /** Shown to a visitor who has not chosen a mode. */
    defaultMode: colorModeSchema,
  })
  .readonly();

/** One rental house. Settings are added with the first screen that needs them. */
export const tenantSchema = z
  .object({
    id: tenantIdSchema,
    slug: tenantSlugSchema,
    name: z.string().trim().min(1),
    /** Every host the tenant is served on: its subdomain and its own domains. */
    hosts: z.array(hostSchema).min(1).readonly(),
    defaultLocale: localeSchema,
    currency: currencySchema,
    theme: tenantThemeSchema,
  })
  .readonly();

export type Tenant = z.infer<typeof tenantSchema>;
