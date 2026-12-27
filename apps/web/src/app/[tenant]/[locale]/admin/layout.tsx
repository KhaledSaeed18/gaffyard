import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { ResetDemoData } from '@/shared/api/reset-demo-data';
import { WorkspaceShell } from '@/shared/shell/workspace-shell';
import { currentSite } from '@/shared/tenant/current-tenant';

/** Nothing here is for search engines. This hides nothing: the API decides who may see what. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { readonly children: ReactNode }) {
  const { tenant } = await currentSite();
  const t = await getTranslations('demoData.reset');
  return (
    <WorkspaceShell
      area="admin"
      tools={
        <ResetDemoData
          tenant={{ id: tenant.id, slug: tenant.slug, defaultLocale: tenant.defaultLocale }}
          texts={{
            action: t('action'),
            title: t('title'),
            description: t('description'),
            cancel: t('cancel'),
            done: t('done'),
            failed: t('failed'),
          }}
        />
      }
    >
      {children}
    </WorkspaceShell>
  );
}
