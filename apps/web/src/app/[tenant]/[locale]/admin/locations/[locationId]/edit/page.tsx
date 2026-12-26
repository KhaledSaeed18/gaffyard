import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { EditLocationScreen, LocationSkeleton } from '@/features/locations';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { currentSite } from '@/shared/tenant/current-tenant';
import { LocationsFrame } from '../../locations-frame';

type Props = PageProps<'/[tenant]/[locale]/admin/locations/[locationId]/edit'>;

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await currentSite();
  const t = await getTranslations('locations.form');
  return { title: t('editPageTitle', { tenant: tenant.name }), robots: { index: false } };
}

export default function EditLocationPage({ params }: Props) {
  return (
    <LocationsFrame>
      <Suspense fallback={<LocationSkeleton />}>
        <Screen params={params} />
      </Suspense>
    </LocationsFrame>
  );
}

/** The id is only known when the page is requested, so it is read below `Suspense`. */
async function Screen({ params }: Pick<Props, 'params'>) {
  const { locationId } = await params;
  return <EditLocationScreen locationId={locationId} permissions={demoPermissions} />;
}
