import { AppShell } from '@astryxdesign/core/AppShell';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { HStack } from '@astryxdesign/core/Stack';
import { TopNav, TopNavHeading } from '@astryxdesign/core/TopNav';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { localePath, routes } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';
import { navigationLinks } from './navigation-texts';
import { Preferences } from './preferences';
import { RouteFocus } from './route-focus';
import { ShellErrorTexts } from './shell-error-texts';
import { TopNavLinks } from './top-nav-links';

/**
 * The frame of the public site, from the template `shell-top-nav`: one bar, and a page that grows with
 * its content.
 *
 * Widths (rule U12): from 768 px on, the items are in the bar. Below, the bar has the name of the tenant
 * and a button that opens the items in a drawer. The content is at most 1100 px wide, and the footer
 * wraps.
 */
export async function StorefrontShell({ children }: { readonly children: ReactNode }) {
  const { tenant, locale } = await currentSite();
  const t = await getTranslations('areas');
  return (
    <AppShell
      height="auto"
      variant="surface"
      topNav={
        <TopNav
          label={t('storefront.name')}
          heading={
            <TopNavHeading heading={tenant.name} headingHref={localePath(locale, routes.home)} />
          }
          startContent={<TopNavLinks links={await navigationLinks('storefront', locale)} />}
        />
      }
    >
      <RouteFocus locale={locale} />
      <Layout
        height="auto"
        contentWidth={1100}
        content={
          <LayoutContent padding={6}>
            <ShellErrorTexts area="storefront">{children}</ShellErrorTexts>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={6} hasDivider>
            <HStack gap={6} vAlign="end" wrap="wrap">
              <Preferences orientation="horizontal" />
            </HStack>
          </LayoutFooter>
        }
      />
    </AppShell>
  );
}
