import { createHash } from 'node:crypto';
import { themePalette } from '@astryxdesign/core/palette';
import { type DefinedTheme, generateThemeCSS } from '@astryxdesign/core/theme';
import type { ThemePreset } from '@gaffyard/contracts/tenant';
import { extendPreset } from '@/shared/theme/preset-themes';

interface TenantThemeInput {
  readonly slug: string;
  readonly accent: string;
  readonly preset: ThemePreset;
  readonly astryxVersion: string;
}

/**
 * The preset recoloured with the tenant's accent: one complete theme stylesheet, and the theme object
 * for the browser. The object says that it is built, so the browser generates no second copy of the
 * CSS, and it has no icons, because they are React elements that only client code can create.
 *
 * The file name has a hash of the CSS itself and of the Astryx version, so whatever changes the CSS,
 * be it the accent, a preset, the brand theme, Astryx or this function, also changes the URL. That is
 * what makes it safe to cache the file forever.
 */
export function createTenantTheme({ slug, accent, preset, astryxVersion }: TenantThemeInput): {
  readonly fileName: string;
  readonly css: string;
  readonly theme: DefinedTheme;
} {
  const { icons: _icons, ...theme } = extendPreset[preset]({
    name: `tenant-${slug}`,
    // The recipe is pinned, so that an Astryx upgrade does not change the shades of a brand colour.
    palette: themePalette({ accent, recipe: 'astryx-oklch-v2' }),
  });
  const { prose, component } = generateThemeCSS(theme);
  // The layers in which Astryx itself puts the two parts of a theme.
  const css = `@layer reset, astryx-base, astryx-theme;\n@layer reset {\n${prose}\n}\n@layer astryx-theme {\n${component}\n}\n`;
  const hash = createHash('sha256').update(astryxVersion).update(css).digest('hex').slice(0, 12);
  return { fileName: `${slug}-${hash}.css`, css, theme: { ...theme, __built: true } };
}

/** The slug in a file name of `createTenantTheme`. */
export function slugOfFileName(fileName: string): string | undefined {
  return /^(.+)-[0-9a-f]{12}\.css$/.exec(fileName)?.[1];
}
