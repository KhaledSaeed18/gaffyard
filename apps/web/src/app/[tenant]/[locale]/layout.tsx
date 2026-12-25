// Only this file may import a stylesheet: `no-css-import` in biome.json leaves out its path.
import '../../globals.css';
import { colorVars } from '@astryxdesign/core/theme/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Metadata } from 'next';
import { preinit } from 'react-dom';
import { env } from '@/env';
import { locales } from '@/shared/i18n/locales';
import { Providers } from '@/shared/providers/providers';
import { currentSite } from '@/shared/tenant/current-tenant';
import { tenantSiteUrl } from '@/shared/tenant/site-url';
import { tenantTheme } from '@/shared/tenant/tenant-theme.server';
import { tenants } from '@/shared/tenant/tenants.server';
import { modeAttributes } from '@/shared/theme/color-mode';
import { InlineScript } from '@/shared/theme/inline-script';

const styles = stylex.create({
  // `Theme` has the colours of a theme but does not paint the page with them.
  page: { backgroundColor: colorVars['--color-background-body'] },
});

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await currentSite();
  return {
    metadataBase: tenantSiteUrl(tenant, env.NEXT_PUBLIC_SITE_URL),
    title: tenant.name,
    description: `Cinema and AV equipment from ${tenant.name}.`,
  };
}

/**
 * Prerenders every known tenant. Until M8 that is all of them, because they come from the seed data.
 * A tenant added later would be rendered on its first request, which is not tested yet.
 */
export function generateStaticParams() {
  return tenants.flatMap(({ slug }) =>
    Object.keys(locales).map((locale) => ({ tenant: slug, locale })),
  );
}

export default async function RootLayout({ children }: LayoutProps<'/[tenant]/[locale]'>) {
  const { tenant, locale } = await currentSite();
  const { defaultMode } = tenant.theme;
  const { fileName, theme } = await tenantTheme(tenant);
  // React puts a blocking <link> into <head>, so a page never shows the colours of another theme.
  preinit(`/api/tenant-theme/${fileName}`, { as: 'style', precedence: 'tenant' });
  const modeProps =
    defaultMode === 'system' ? {} : Object.fromEntries(modeAttributes.map((a) => [a, defaultMode]));
  return (
    // The script changes attributes of <html> before React compares them. This covers no child.
    <html
      {...locales[locale]}
      data-astryx-theme={theme.name}
      {...modeProps}
      suppressHydrationWarning
    >
      <head>
        <InlineScript />
      </head>
      <body {...stylex.props(styles.page)}>
        <Providers theme={theme} defaultMode={defaultMode}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
