'use client';

import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/Stack';
import { type Location, type LocationId, locationIdSchema } from '@gaffyard/contracts/location';
import { ErrorState } from '@gaffyard/ui/ErrorState';
import { LoadingState } from '@gaffyard/ui/LoadingState';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useErrorText } from '@/shared/api/use-error-text';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';
import { useFocusAfterRetry } from '@/shared/lib/title-focus';
import { locationQueries } from '../api/location-queries';

interface LocationLoaderProps<Id extends string> {
  readonly locationId: Id;
  readonly children: (location: Location) => ReactNode;
}

/** Shows one location with `children`, and every state in which there is none. */
export function LocationLoader({ locationId, children }: LocationLoaderProps<string>) {
  const id = locationIdSchema.safeParse(locationId);
  // No location can have an id of another form, so there is nothing to ask the API.
  return id.success ? (
    <LoadedLocation locationId={id.data}>{children}</LoadedLocation>
  ) : (
    <LocationNotFound />
  );
}

function LoadedLocation({ locationId, children }: LocationLoaderProps<LocationId>) {
  const t = useTranslations('locations');
  const errorText = useErrorText();
  const query = useQuery(locationQueries.detail(locationId));
  const onRetry = useFocusAfterRetry(query.isError);
  if (query.isPending) {
    return <LocationSkeleton />;
  }
  // Also when an older answer is there: it was deleted in the meantime.
  if (query.isError && query.error.code === 'location_not_found') {
    return <LocationNotFound />;
  }
  return (
    <VStack gap={4}>
      {query.isError && (
        <ErrorState
          title={t(query.data ? 'detail.refreshError' : 'detail.loadError')}
          description={errorText(query.error)}
          retry={{
            label: t('retry'),
            onRetry: () => {
              onRetry();
              query.refetch();
            },
            isPending: query.isFetching,
          }}
        />
      )}
      {query.data && children(query.data)}
    </VStack>
  );
}

function LocationNotFound() {
  const t = useTranslations('locations.detail');
  const tError = useTranslations('apiErrors');
  const locale = usePageLocale();
  return (
    <EmptyState
      title={t('notFound')}
      description={tError('location_not_found')}
      headingLevel={1}
      actions={<Button label={t('backToList')} href={localePath(locale, routes.locations)} />}
    />
  );
}

export function LocationSkeleton() {
  const t = useTranslations('locations.detail');
  return (
    <LoadingState label={t('loading')}>
      <Skeleton width="40%" height={32} />
      <Skeleton height={240} index={1} />
    </LoadingState>
  );
}
