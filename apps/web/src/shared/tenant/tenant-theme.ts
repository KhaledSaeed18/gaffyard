import { createHash } from 'node:crypto';
import { themePalette } from '@astryxdesign/core/palette';
import { type DefinedTheme, defineTheme, generateThemeCSS } from '@astryxdesign/core/theme';
import type { Locale } from '@gaffyard/contracts/locale';
import type { ThemePreset } from '@gaffyard/contracts/tenant';
import { isLocale } from '@/shared/i18n/locales';
import { extendPreset } from '@/shared/theme/preset-themes';

interface TenantThemeInput {
  readonly slug: string;
  readonly accent: string;
  readonly preset: ThemePreset;
  readonly locale: Locale;
}

/**
 * The font of a script that no theme font has. Fustat comes with the stock theme `gothic`, whose
 * `fonts.css` is in `globals.css`. Only the theme of Arabic pages names it, so no other page loads it
 * (DEC-41).
 */
const scriptFonts: Readonly<Record<Locale, string | undefined>> = { en: undefined, ar: 'Fustat' };

/**
 * Right after the font of the theme, which keeps the Latin letters and digits, and before the system
 * fonts, which have Arabic letters of their own.
 */
function withFont(theme: DefinedTheme, font: string): DefinedTheme {
  const names = ['--font-family-body', '--font-family-heading'] as const;
  const stacks = names.map((name) => {
    const [first, ...others] = String(theme.tokens[name]).split(', ');
    return [name, [first, font, ...others].join(', ')];
  });
  return defineTheme({ name: theme.name, extends: theme, tokens: Object.fromEntries(stacks) });
}

/**
 * The preset recoloured with the tenant's accent: one complete theme stylesheet, and the theme object
 * for the browser. The object says that it is built, so the browser generates no second copy of the
 * CSS, and it has no icons, because they are React elements that only client code can create.
 *
 * The file name has a hash of the CSS itself, so whatever changes the CSS, be it the accent, a preset,
 * the brand theme, Astryx or this function, also changes the URL. That is what makes it safe to cache
 * the file forever.
 */
export function createTenantTheme({ slug, accent, preset, locale }: TenantThemeInput): {
  readonly fileName: string;
  readonly css: string;
  readonly theme: DefinedTheme;
} {
  const font = scriptFonts[locale];
  const latinTheme = extendPreset[preset]({
    name: `tenant-${slug}-${locale}`,
    // The recipe is pinned, so that an Astryx upgrade does not change the shades of a brand colour.
    palette: themePalette({ accent, recipe: 'astryx-oklch-v2' }),
  });
  const { icons: _icons, ...theme } = font ? withFont(latinTheme, font) : latinTheme;
  const { prose, component } = generateThemeCSS(theme);
  // The layers in which Astryx itself puts the two parts of a theme.
  const css = `@layer reset, astryx-base, astryx-theme;\n@layer reset {\n${prose}\n}\n@layer astryx-theme {\n${component}\n}\n`;
  const hash = createHash('sha256').update(css).digest('hex').slice(0, 12);
  return { fileName: `${slug}.${locale}-${hash}.css`, css, theme: { ...theme, __built: true } };
}

/** What a file name of `createTenantTheme` is for. A slug has no dot, so there is one way to read it. */
export function siteOfFileName(fileName: string): { slug: string; locale: Locale } | undefined {
  const [, slug = '', locale = ''] = /^([^.]+)\.([a-z]+)-[0-9a-f]{12}\.css$/.exec(fileName) ?? [];
  return isLocale(locale) ? { slug, locale } : undefined;
}
