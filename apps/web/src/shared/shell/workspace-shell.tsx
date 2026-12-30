import { AppShell } from '@astryxdesign/core/AppShell';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { SideNav, SideNavHeading, SideNavSection } from '@astryxdesign/core/SideNav';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TopNav } from '@astryxdesign/core/TopNav';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { LinkOnDemand } from '@/shared/lib/link-on-demand';
import { localePath, routes } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';
import { AreaBreadcrumbs } from './area-breadcrumbs';
import { type Area, navigation } from './areas';
import { CommandMenu } from './command-menu';
import { navigationLinks } from './navigation-texts';
import { Preferences } from './preferences';
import { RouteFocus } from './route-focus';
import { ShellErrorTexts } from './shell-error-texts';
import { SideNavLinks } from './side-nav-links';
import { StartSideBar } from './start-side-bar';
import { TenantHeading } from './tenant-heading';

interface WorkspaceShellProps {
  readonly area: Exclude<Area, 'storefront'>;
  /** Buttons for the whole area, below the navigation. */
  readonly tools?: ReactNode;
  readonly children: ReactNode;
}

/**
 * The frame of the areas in which people work: a side bar, and above the page a row with the breadcrumbs
 * and the search. Staff areas are from the template `shell-side-nav`. The customer portal is from
 * `shell-nav`, which has the name of the rental house in a bar on top.
 *
 * Widths (rule U12): from 768 px on, the side bar stands next to the page. Below, its content is in a
 * drawer, and a bar on top has the button that opens it. The page fills the window and scrolls by itself.
 *
 * `LayerProvider` is around all of it, so that a toast stays while the visitor goes on to another page.
 */
export async function WorkspaceShell({ area, tools, children }: WorkspaceShellProps) {
  const { tenant, locale } = await currentSite();
  const t = await getTranslations('areas');
  const tShell = await getTranslations('shell');
  const links = await navigationLinks(area, locale);
  const own = links.filter(({ leavesArea }) => !leavesArea);
  const name = t(`${area}.name`);
  const home = localePath(locale, navigation[area][0].page);
  const isPortal = area === 'account';
  return (
    <LayerProvider>
      <AppShell
        {...(isPortal ? { variant: 'surface' } : {})}
        topNav={
          isPortal && (
            <TopNav
              label={t('storefront.name')}
              heading={
                <TenantHeading
                  as={LinkOnDemand}
                  name={tenant.name}
                  href={localePath(locale, routes.home)}
                />
              }
            />
          )
        }
        sideNav={
          <SideNav
            aria-label={name}
            header={
              <SideNavHeading
                heading={name}
                headingHref={home}
                {...(isPortal ? {} : { subheading: tenant.name })}
              />
            }
            footer={
              <VStack gap={4}>
                {tools}
                <Text type="supporting">{tShell('signedOut')}</Text>
                <Preferences orientation="vertical" />
              </VStack>
            }
          >
            <SideNavSection title={name} isHeaderHidden>
              <SideNavLinks links={own} />
            </SideNavSection>
            <SideNavSection title={tShell('elsewhere')}>
              <SideNavLinks links={links.filter(({ leavesArea }) => leavesArea)} />
            </SideNavSection>
          </SideNav>
        }
      >
        <RouteFocus locale={locale} />
        <Layout
          height="fill"
          header={
            <LayoutHeader hasDivider>
              <HStack gap={4} vAlign="center" hAlign="between">
                <StartSideBar />
                <AreaBreadcrumbs
                  label={tShell('breadcrumbs')}
                  area={{ name, href: home }}
                  links={own}
                />
                <CommandMenu
                  label={tShell('search')}
                  emptyText={tShell('noResults')}
                  links={links}
                />
              </HStack>
            </LayoutHeader>
          }
          content={
            <LayoutContent padding={6}>
              <ShellErrorTexts area={area}>{children}</ShellErrorTexts>
            </LayoutContent>
          }
        />
      </AppShell>
    </LayerProvider>
  );
}
