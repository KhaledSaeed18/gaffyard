import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AreaOverview } from '@/shared/shell/area-overview';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('areas');
  return { title: t('admin.name') };
}

export default function AdminPage() {
  return <AreaOverview area="admin" />;
}
