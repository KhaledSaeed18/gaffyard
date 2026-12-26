import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LocationsScreen } from '@/features/locations';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('locations.list');
  return { title: t('pageTitle') };
}

export default function LocationsPage() {
  return <LocationsScreen permissions={demoPermissions} />;
}
