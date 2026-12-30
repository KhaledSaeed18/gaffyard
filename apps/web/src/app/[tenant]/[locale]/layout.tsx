// Only this file may import a stylesheet: `no-css-import` in biome.json leaves out its path.
import '../../globals.css';
import { colorVars } from '@astryxdesign/core/theme/tokens.stylex';
import { neutralIconRegistry } from '@astryxdesign/theme-neutral';
import * as stylex from '@stylexjs/stylex';
import type { Metadata, Viewport } from 'next';
import { getTranslations } from 'next-intl/server';
import { preinit } from 'react-dom';
import { env } from '@/env';
import { AstryxStrings } from '@/shared/i18n/astryx-strings';
import { locales } from '@/shared/i18n/locales';
import { Providers } from '@/shared/providers/providers';
import { currentSite } from '@/shared/tenant/current-tenant';
import { tenantSiteUrl } from '@/shared/tenant/site-url';
import { tenantTheme } from '@/shared/tenant/tenant-theme.server';
import { tenants } from '@/shared/tenant/tenants.server';
import { modeAttributes } from '@/shared/theme/color-mode';
import { InlineScript } from '@/shared/theme/inline-script';

const styles = stylex.create({
  // Everything in the colours of the mode follows this: Astryx's `Theme`, its tokens and the browser.
  root: {
    colorScheme: {
      default: 'light dark',
      ':is([data-gy-mode="light"])': 'light',
      ':is([data-gy-mode="dark"])': 'dark',
    },
  },
  // `Theme` has the colours of a theme but does not paint the page with them.
  page: { backgroundColor: colorVars['--color-background-body'] },
  // The optional ligatures of the Arabic font put letters on top of each other. The joining of letters
  // is not one of them.
  arabic: { fontVariantLigatures: 'no-common-ligatures' },
});

/** The shells keep clear of the notch and the home indicator themselves. */
export const viewport: Viewport = { viewportFit: 'cover' };

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await currentSite();
  const t = await getTranslations('site');
  return {
    metadataBase: tenantSiteUrl(tenant, env.NEXT_PUBLIC_SITE_URL),
    title: { default: tenant.name, template: `%s · ${tenant.name}` },
    description: t('description', { tenant: tenant.name }),
  };
}

/**
 * Prerenders every known tenant in each of its locales. Until M8 that is all of them, because they come
 * from the seed data. A tenant added later would be rendered on its first request, which is not tested
 * yet.
 */
export function generateStaticParams() {
  return tenants.flatMap(({ slug, locales: offered }) =>
    offered.map((locale) => ({ tenant: slug, locale })),
  );
}

export default async function RootLayout({ children }: LayoutProps<'/[tenant]/[locale]'>) {
  const { tenant, locale } = await currentSite();
  const { defaultMode } = tenant.theme;
  const { fileName, theme } = await tenantTheme(tenant, locale);
  const { lang, dir } = locales[locale];
  // React puts a blocking <link> into <head>, so a page never shows the colours of another theme.
  preinit(`/api/tenant-theme/${fileName}`, { as: 'style', precedence: 'tenant' });
  const modeProps =
    defaultMode === 'system' ? {} : Object.fromEntries(modeAttributes.map((a) => [a, defaultMode]));
  return (
    // The script changes attributes of <html> before React compares them. This covers no child.
    <html
      lang={lang}
      dir={dir}
      data-astryx-theme={theme.name}
      {...modeProps}
      {...stylex.props(styles.root)}
      suppressHydrationWarning
    >
      <head>
        <InlineScript />
      </head>
      <body {...stylex.props(styles.page, locale === 'ar' && styles.arabic)}>
        <AstryxStrings locale={locale}>
          {/* The icons from here: client code that imports them has all of the theme `neutral` (DEC-36). */}
          <Providers theme={{ ...theme, icons: neutralIconRegistry }}>{children}</Providers>
        </AstryxStrings>
      </body>
    </html>
  );
}
