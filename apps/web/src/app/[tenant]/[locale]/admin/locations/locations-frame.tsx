import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { DataProvider } from '@/shared/api/data-provider';
import { ClientMessages } from '@/shared/i18n/client-messages';
import { currentSite } from '@/shared/tenant/current-tenant';

/**
 * What the pages of the locations have around them until the back office has a shell (M0 PR 5): the main
 * region of the page, the data and the texts of the feature. The shell takes over the first two.
 */
export async function LocationsFrame({ children }: { readonly children: ReactNode }) {
  const { tenant } = await currentSite();
  const t = await getTranslations('dataHost');
  return (
    <Layout
      content={
        <LayoutContent role="main">
          <DataProvider
            tenant={{ id: tenant.id, slug: tenant.slug, defaultLocale: tenant.defaultLocale }}
            startFailure={{
              title: t('title'),
              description: t('description'),
              retryLabel: t('retry'),
            }}
          >
            <ClientMessages namespaces={['locations', 'apiErrors', 'fieldErrors']}>
              {children}
            </ClientMessages>
          </DataProvider>
        </LayoutContent>
      }
    />
  );
}
