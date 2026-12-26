import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AreaOverview } from '@/shared/shell/area-overview';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('areas');
  return { title: t('account.name') };
}

export default function AccountPage() {
  return <AreaOverview area="account" />;
}
