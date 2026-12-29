import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Link } from '@astryxdesign/core/Link';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LinkOnDemand } from '@/shared/lib/link-on-demand';
import { localePath, routes } from '@/shared/lib/routes';
import { currentSite } from '@/shared/tenant/current-tenant';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('signedOut');
  return { title: t('title') };
}

/** Says it and does nothing: a page that signs out when it is opened could be opened by any link. */
export default async function SignedOutPage() {
  const { locale } = await currentSite();
  const t = await getTranslations('signedOut');
  return (
    <EmptyState
      title={t('title')}
      description={t('description')}
      headingLevel={1}
      // The actions are below each other. Next to each other, a phone would cut off the button.
      isCompact
      actions={
        <>
          <Button label={t('signIn')} variant="primary" href={localePath(locale, routes.signIn)} />
          <Link as={LinkOnDemand} href={localePath(locale, routes.home)}>
            {t('home')}
          </Link>
        </>
      }
    />
  );
}
