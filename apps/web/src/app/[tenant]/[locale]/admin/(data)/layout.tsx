import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { DataProvider } from '@/shared/api/data-provider';
import { currentSite } from '@/shared/tenant/current-tenant';

/**
 * The pages of the back office that show data from the API. The folder is not part of their address. The
 * other pages, such as the overview, do not load what is needed for data (DEC-45).
 */
export default async function DataLayout({ children }: { readonly children: ReactNode }) {
  const { tenant } = await currentSite();
  const t = await getTranslations('demoData');
  return (
    <DataProvider
      tenant={{ id: tenant.id, slug: tenant.slug, defaultLocale: tenant.defaultLocale }}
      startFailure={{
        title: t('startFailure.title'),
        description: t('startFailure.description'),
        retryLabel: t('startFailure.retry'),
      }}
    >
      {children}
    </DataProvider>
  );
}
