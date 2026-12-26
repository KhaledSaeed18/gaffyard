'use client';

import { useToast } from '@astryxdesign/core/Toast';
import type { Permission } from '@gaffyard/contracts/permission';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { can } from '@/shared/auth/can';
import { useFormVisit } from '@/shared/form/use-form-visit';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';
import { locationMutations } from '../api/location-queries';
import { newLocation } from '../model/new-location';
import { LocationForm } from './location-form';
import { NoPermission } from './no-permission';

export function CreateLocationScreen({
  permissions,
}: {
  readonly permissions: readonly Permission[];
}) {
  return can(permissions, 'location.create') ? <CreateLocation /> : <NoPermission />;
}

function CreateLocation() {
  const t = useTranslations('locations');
  const locale = usePageLocale();
  const router = useRouter();
  const showToast = useToast();
  const visit = useFormVisit();
  const create = useMutation(locationMutations.create());
  return (
    <LocationForm
      key={visit.key}
      title={t('form.createTitle')}
      submitLabel={t('form.create')}
      defaultValues={newLocation}
      save={create.mutateAsync}
      error={create.error}
      onSaved={({ id, name }) => {
        visit.finish();
        showToast({ body: t('created', { name }) });
        router.push(localePath(locale, routes.location(id)));
      }}
      onCancel={() => {
        visit.finish();
        create.reset();
        router.push(localePath(locale, routes.locations));
      }}
    />
  );
}
