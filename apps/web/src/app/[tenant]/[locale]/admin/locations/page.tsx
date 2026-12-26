import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { LocationsScreen, LocationsSkeleton } from '@/features/locations';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { ResetDemoDataButton } from '@/shared/api/reset-demo-data-button';
import { currentSite } from '@/shared/tenant/current-tenant';
import { LocationsFrame } from './locations-frame';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await currentSite();
  const t = await getTranslations('locations.list');
  return { title: t('pageTitle', { tenant: tenant.name }), robots: { index: false } };
}

export default async function LocationsPage() {
  const t = await getTranslations('locations.reset');
  return (
    <LocationsFrame>
      {/* The state in the URL is only known in the browser. */}
      <Suspense fallback={<LocationsSkeleton />}>
        <LocationsScreen
          permissions={demoPermissions}
          demoActions={
            <ResetDemoDataButton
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
        />
      </Suspense>
    </LocationsFrame>
  );
}
