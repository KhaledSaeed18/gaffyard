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
import { useErrorRetry, useErrorText } from '@/shared/api/use-error-text';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';
import { useFocusAfterReplacement, useFocusAfterRetry } from '@/shared/lib/title-focus';
import { locationQueries } from '../api/location-queries';

interface LocationLoaderProps<Id extends string> {
  readonly locationId: Id;
  /** Asks the API again although an answer is there, for a form that starts from it. */
  readonly isAlwaysFresh?: boolean;
  readonly children: (location: Location) => ReactNode;
}

/** Shows one location with `children`, and every state in which there is none. */
export function LocationLoader({ locationId, ...props }: LocationLoaderProps<string>) {
  const id = locationIdSchema.safeParse(locationId);
  // No location can have an id of another form, so there is nothing to ask the API.
  return id.success ? <LoadedLocation {...props} locationId={id.data} /> : <LocationNotFound />;
}

function LoadedLocation({
  locationId,
  isAlwaysFresh = false,
  children,
}: LocationLoaderProps<LocationId>) {
  const t = useTranslations('locations');
  const errorText = useErrorText();
  const errorRetry = useErrorRetry();
  const query = useQuery({
    ...locationQueries.detail(locationId),
    ...(isAlwaysFresh && { refetchOnMount: 'always' as const }),
  });
  const onRetry = useFocusAfterRetry(query.isError);
  // Also when an older answer is there: it was deleted in the meantime.
  const isGone = query.isError && query.error.code === 'location_not_found';
  useFocusAfterReplacement(isGone && query.data !== undefined);
  if (query.isPending) {
    return <LocationSkeleton />;
  }
  if (isGone) {
    return <LocationNotFound />;
  }
  return (
    <VStack gap={4}>
      {query.isError && (
        <ErrorState
          title={t(query.data ? 'detail.refreshError' : 'detail.loadError')}
          description={errorText(query.error)}
          retry={errorRetry(query.error, {
            label: t('retry'),
            onRetry: () => {
              onRetry();
              query.refetch();
            },
            isPending: query.isFetching,
          })}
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
