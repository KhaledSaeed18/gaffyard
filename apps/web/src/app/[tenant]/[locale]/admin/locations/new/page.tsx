import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CreateLocationScreen } from '@/features/locations';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';
import { currentSite } from '@/shared/tenant/current-tenant';
import { LocationsFrame } from '../locations-frame';

export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await currentSite();
  const t = await getTranslations('locations.form');
  return { title: t('createPageTitle', { tenant: tenant.name }), robots: { index: false } };
}

export default function NewLocationPage() {
  return (
    <LocationsFrame>
      <CreateLocationScreen permissions={demoPermissions} />
    </LocationsFrame>
  );
}
