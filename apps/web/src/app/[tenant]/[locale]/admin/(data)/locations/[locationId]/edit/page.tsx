import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { EditLocationScreen, LocationSkeleton } from '@/features/locations';
import { demoPermissions } from '@/shared/api/mock/demo-permissions';

type Props = PageProps<'/[tenant]/[locale]/admin/locations/[locationId]/edit'>;

/** The build does not know the ids, and the navigation of the shell needs the whole address (DEC-53). */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('locations.form');
  return { title: t('editPageTitle') };
}

export default function EditLocationPage({ params }: Props) {
  return (
    <Suspense fallback={<LocationSkeleton />}>
      <Screen params={params} />
    </Suspense>
  );
}

/** The id is only known when the page is requested, so it is read below `Suspense`. */
async function Screen({ params }: Pick<Props, 'params'>) {
  const { locationId } = await params;
  return <EditLocationScreen locationId={locationId} permissions={demoPermissions} />;
}
