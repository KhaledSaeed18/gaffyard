import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Link } from '@astryxdesign/core/Link';
import { getTranslations } from 'next-intl/server';
import { localePath } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';
import { type Area, navigation } from './areas';

/** For an unknown page, inside the shell of its area and with the way back to its home page. */
export async function NotFoundMessage({ area }: { readonly area: Area }) {
  const { locale } = await currentSite();
  const t = await getTranslations('notFound');
  const [home] = navigation[area];
  return (
    <EmptyState
      title={t('title')}
      description={t('description')}
      headingLevel={1}
      actions={<Link href={localePath(locale, home.page)}>{t('home')}</Link>}
    />
  );
}
