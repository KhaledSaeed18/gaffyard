import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CreateLocationScreen } from '@/features/locations';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('locations.form');
  return { title: t('createPageTitle') };
}

export default function NewLocationPage() {
  return <CreateLocationScreen permissions={demoPermissions} />;
}
