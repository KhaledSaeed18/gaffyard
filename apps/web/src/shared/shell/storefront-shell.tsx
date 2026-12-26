import { AppShell } from '@astryxdesign/core/AppShell';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { TopNav } from '@astryxdesign/core/TopNav';
import { colorVars } from '@astryxdesign/core/theme/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { localePath, routes } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';
import { navigationLinks } from './navigation-texts';
import { Preferences } from './preferences';
import { RouteFocus } from './route-focus';
import { ShellErrorTexts } from './shell-error-texts';
import { TenantHeading } from './tenant-heading';
import { TopNavLinks } from './top-nav-links';

const styles = stylex.create({
  page: { minHeight: '100dvh', backgroundColor: colorVars['--color-background-surface'] },
  // Astryx makes the shell as high as the window, which would leave the footer below it.
  shell: { minHeight: 0, flexGrow: 1 },
});

/**
 * The frame of the public site, from the template `shell-top-nav`: one bar, and a page that grows with
 * its content.
 *
 * Widths (rule U12): from 768 px on, the items are in the bar. Below, the bar has the name of the tenant
 * and a button that opens the items in a drawer. The content is at most 1100 px wide, and the footer
 * wraps. The footer is after the shell and not in it, because the shell puts all of its content into the
 * landmark `main`, where a footer is no landmark of the page.
 */
export async function StorefrontShell({ children }: { readonly children: ReactNode }) {
  const { tenant, locale } = await currentSite();
  const t = await getTranslations('areas');
  return (
    <VStack xstyle={styles.page}>
      <AppShell
        height="auto"
        xstyle={styles.shell}
        variant="surface"
        topNav={
          <TopNav
            label={t('storefront.name')}
            heading={<TenantHeading name={tenant.name} href={localePath(locale, routes.home)} />}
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
        />
      </AppShell>
      <Layout
        height="auto"
        contentWidth={1100}
        footer={
          <LayoutFooter role="contentinfo" padding={6} hasDivider>
            <HStack gap={6} vAlign="end" wrap="wrap">
              <Preferences orientation="horizontal" />
            </HStack>
          </LayoutFooter>
        }
      />
    </VStack>
  );
}
