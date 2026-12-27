import './zod-setup.ts';
import { z } from 'zod';
import { currencySchema } from './currency.ts';
import { idSchema } from './id.ts';
import { localeSchema } from './locale.ts';

export const tenantIdSchema = idSchema('ten', 'TenantId');

export type TenantId = z.infer<typeof tenantIdSchema>;

/** One lower-case DNS label, because `<slug>.<domain>` is a host of the tenant. */
const dnsLabel = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';

/**
 * A slug is the first segment of a path inside the app and the first label of a host. These would be
 * taken for something else there: the API and the product's own site. The locales are not reserved,
 * because no public path contains a slug (DEC-34).
 */
const reservedSlugs: ReadonlySet<string> = new Set(['api', 'www']);
const tenantSlugSchema = z
  .string()
  .regex(new RegExp(`^${dnsLabel}$`))
  .refine((slug) => !reservedSlugs.has(slug), 'This name is reserved');

/** A host name as `Host` carries it, in lower case and without a port. */
const hostSchema = z
  .string()
  .max(253)
  .regex(new RegExp(`^${dnsLabel}(?:\\.${dnsLabel})+$`));

/**
 * The looks a tenant starts from: the product's own theme and six of Astryx's stock themes. The
 * seventh, `gothic`, has no light version, so it needs a way to fix the mode of a tenant first (DEC-36).
 */
export const themePresetSchema = z.enum([
  'gaffyard',
  'neutral',
  'stone',
  'matcha',
  'butter',
  'chocolate',
  'y2k',
]);

export type ThemePreset = z.infer<typeof themePresetSchema>;

export const colorModeSchema = z.enum(['light', 'dark', 'system']);

export type ColorMode = z.infer<typeof colorModeSchema>;

/** An IANA name such as `Asia/Dubai`. An offset would be wrong for half a year where clocks change. */
const timeZoneSchema = z
  .string()
  .regex(/^[A-Z]\w+(?:\/[\w+-]+)+$/)
  .refine(isKnownTimeZone, 'This time zone does not exist');

function isKnownTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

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
    /** Every host the tenant is served on. The first is the primary one, for links from outside. */
    hosts: z.array(hostSchema).min(1).readonly(),
    /** The languages of the site. A path with any other is a 404. */
    locales: z
      .array(localeSchema)
      .min(1)
      .refine((locales) => new Set(locales).size === locales.length, 'A locale is there twice')
      .readonly(),
    /** For a path that names no locale. */
    defaultLocale: localeSchema,
    /** Dates and times are shown in it, wherever the visitor is (rule T8). */
    timeZone: timeZoneSchema,
    currency: currencySchema,
    theme: tenantThemeSchema,
  })
  .refine(({ locales, defaultLocale }) => locales.includes(defaultLocale), {
    path: ['defaultLocale'],
    message: 'The default locale is not one of the locales',
  })
  .readonly();

export type Tenant = z.infer<typeof tenantSchema>;
