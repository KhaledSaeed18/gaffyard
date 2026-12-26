'use client';

import { useToast } from '@astryxdesign/core/Toast';
import type { Location } from '@gaffyard/contracts/location';
import type { Permission } from '@gaffyard/contracts/permission';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/shared/api/api-error';
import { useErrorText } from '@/shared/api/use-error-text';
import { can } from '@/shared/auth/can';
import { useFormVisit } from '@/shared/form/use-form-visit';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';
import { locationMutations, locationQueries } from '../api/location-queries';
import { inputOf } from '../model/location-input';
import { LocationForm } from './location-form';
import { LocationLoader } from './location-loader';
import { NoPermission } from './no-permission';

interface EditLocationScreenProps {
  /** As it is in the URL, so it can be anything. */
  readonly locationId: string;
  readonly permissions: readonly Permission[];
}

export function EditLocationScreen({ locationId, permissions }: EditLocationScreenProps) {
  const visit = useFormVisit();
  if (!can(permissions, 'location.update')) {
    return <NoPermission />;
  }
  return (
    <LocationLoader locationId={locationId}>
      {(location) => (
        <EditLocation
          key={`${location.id} ${visit.key}`}
          current={location}
          onFinish={visit.finish}
        />
      )}
    </LocationLoader>
  );
}

interface EditLocationProps {
  readonly current: Location;
  /** It was saved or given up, so the next visit starts from the record as it is then. */
  readonly onFinish: () => void;
}

function EditLocation({ current, onFinish }: EditLocationProps) {
  const t = useTranslations('locations');
  const locale = usePageLocale();
  const router = useRouter();
  const showToast = useToast();
  const client = useQueryClient();
  const errorText = useErrorText();
  // The version the form started from. A newer one in the cache must not be overwritten unseen.
  const [base, setBase] = useState(current);
  const title = useRef<HTMLHeadingElement>(null);
  const shownVersion = useRef(base.version);
  useEffect(() => {
    // The form is a new one for another version, and the button that had the focus is gone.
    if (shownVersion.current !== base.version) {
      shownVersion.current = base.version;
      title.current?.focus();
    }
  }, [base.version]);
  const update = useMutation(locationMutations.update(base));
  const detail = localePath(locale, routes.location(base.id));
  return (
    <LocationForm
      key={base.version}
      titleRef={title}
      title={t('form.editTitle', { name: base.name })}
      submitLabel={t('form.save')}
      defaultValues={inputOf(base)}
      save={update.mutateAsync}
      error={update.error}
      onReload={async () => {
        try {
          setBase(await client.fetchQuery({ ...locationQueries.detail(base.id), staleTime: 0 }));
          update.reset();
        } catch (error) {
          if (!(error instanceof ApiError)) {
            throw error;
          }
          showToast({ type: 'error', body: t('form.reloadFailed', { reason: errorText(error) }) });
        }
      }}
      onSaved={({ name }) => {
        onFinish();
        showToast({ body: t('saved', { name }) });
        router.push(detail);
      }}
      onCancel={() => {
        onFinish();
        router.push(detail);
      }}
    />
  );
}
