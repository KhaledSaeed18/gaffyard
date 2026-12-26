import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { LocationsScreen, LocationsSkeleton } from '@/features/locations';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('locations.list');
  return { title: t('pageTitle') };
}

export default function LocationsPage() {
  return (
    // The state in the URL is only known in the browser.
    <Suspense fallback={<LocationsSkeleton />}>
      <LocationsScreen permissions={demoPermissions} />
    </Suspense>
  );
}
