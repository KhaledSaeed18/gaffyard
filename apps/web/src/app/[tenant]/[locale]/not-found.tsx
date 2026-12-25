import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { getTranslations } from 'next-intl/server';
import { localePath, routes } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';

export default async function NotFound() {
  const { locale } = await currentSite();
  const t = await getTranslations('notFound');
  return (
    <Layout
      content={
        <LayoutContent role="main">
          <EmptyState
            title={t('title')}
            description={t('description')}
            headingLevel={1}
            actions={<Link href={localePath(locale, routes.home)}>{t('home')}</Link>}
          />
        </LayoutContent>
      }
    />
  );
}
