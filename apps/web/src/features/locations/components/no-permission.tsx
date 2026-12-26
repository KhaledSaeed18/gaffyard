'use client';

import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { useTranslations } from 'next-intl';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';

/** In place of a form that the API would refuse after it is filled in. */
export function NoPermission() {
  const t = useTranslations('locations.detail');
  const tError = useTranslations('apiErrors');
  const locale = usePageLocale();
  return (
    <EmptyState
      title={tError('forbidden')}
      headingLevel={1}
      actions={<Button label={t('backToList')} href={localePath(locale, routes.locations)} />}
    />
  );
}
