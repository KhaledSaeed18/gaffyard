'use client';

import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { useAnnounce } from '@astryxdesign/core/hooks';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/Stack';
import type { Location, LocationId } from '@gaffyard/contracts/location';
import type { Permission } from '@gaffyard/contracts/permission';
import { DataTable } from '@gaffyard/ui/DataTable';
import { LoadingState } from '@gaffyard/ui/LoadingState';
import { PageHeader } from '@gaffyard/ui/PageHeader';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { debounce, useQueryStates } from 'nuqs';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { useErrorText } from '@/shared/api/use-error-text';
import { can } from '@/shared/auth/can';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useTitleFocus } from '@/shared/lib/use-title-focus';
import { locationQueries, pageSize } from '../api/location-queries';
import { isPageKnown, locationListParams, trailTo } from '../model/location-list-params';
import { fromTableSort, toTableSort } from '../model/table-sort';
import { LocationFilters } from './location-filters';
import { useDeleteDialog } from './use-delete-dialog';
import { useLocationColumns } from './use-location-columns';

/** Loaded after the page, but not with the first press: a dialog that is there knows where to return the focus. */
const DeleteLocationDialog = dynamic(
  () => import('./delete-location-dialog').then((module) => module.DeleteLocationDialog),
  { ssr: false },
);

interface LocationsScreenProps {
  /** Those of the session. They shape the page; the API checks them again (doc 03, section 7). */
  readonly permissions: readonly Permission[];
  /** For the build with the demo data in the browser. */
  readonly demoActions?: ReactNode;
}

/**
 * The list of locations. Everything the visitor chose is in the URL. Changing the order or a filter
 * goes to the first page, because a cursor belongs to one list.
 */
export function LocationsScreen({ permissions, demoActions }: LocationsScreenProps) {
  const t = useTranslations('locations');
  const errorText = useErrorText();
  const locale = usePageLocale();
  const [view, setView] = useQueryStates(locationListParams, { history: 'push' });
  const search = useDebouncedValue(view.search);
  const { openOn, sort, trail } = view;
  // The list on show is still the one of the search before.
  const isSettling = search !== view.search;
  const query = useQuery({
    ...locationQueries.list({ search, openOn, sort, cursor: trail.at(-1) ?? null }),
    // After Back, the cursor is that of the new search already.
    enabled: !(isSettling && trail.length > 0),
  });
  const { data, error, isPlaceholderData } = query;
  const isRefreshing = isPlaceholderData || isSettling;
  const deletion = useDeleteDialog();
  const columns = useLocationColumns({ permissions, onDelete: deletion.open });
  const title = useTitleFocus();
  const onRemoval = useFocusAfterRemoval(data?.items, title);
  useCountAnnouncement(isPlaceholderData ? undefined : data?.total);

  const page = trail.length + 1;
  const nextCursor = data?.nextCursor ?? null;
  const goToFirstPage = () => {
    setView({ trail: null });
    title.current?.focus();
  };
  const goToPage = (next: number) => {
    if (next < page) {
      setView({ trail: trail.slice(0, -1) });
    } else if (nextCursor !== null) {
      setView({ trail: trailTo(nextCursor, trail) });
    }
  };

  const retry =
    error?.code === 'invalid_cursor'
      ? { label: t('list.firstPage'), onRetry: goToFirstPage }
      : { label: t('retry'), onRetry: () => query.refetch(), isPending: query.isFetching };
  const failure = error
    ? {
        title: t(data ? 'list.refreshError' : 'list.loadError'),
        description: errorText(error),
        retry,
      }
    : undefined;

  return (
    <VStack gap={4}>
      <PageHeader
        ref={title}
        title={t('list.title')}
        actions={
          <>
            {demoActions}
            {can(permissions, 'location.create') && (
              <Button
                label={t('list.add')}
                variant="primary"
                href={localePath(locale, routes.newLocation)}
              />
            )}
          </>
        }
      />
      <LocationFilters
        search={view.search}
        openOn={openOn}
        onSearchChange={(value) =>
          // One step back leaves the search, and not one letter of it.
          setView(
            { search: value, trail: null },
            { history: 'replace', limitUrlUpdates: debounce(300) },
          )
        }
        onOpenOnChange={(day) => setView({ openOn: day, trail: null })}
      />
      <DataTable
        label={t('list.title')}
        columns={columns}
        // An empty list says why it is empty, which the list before the new filters cannot know.
        rows={isRefreshing && data?.items.length === 0 ? undefined : data?.items}
        getRowId={({ id }) => id}
        loadingLabel={t('list.loading')}
        isRefreshing={isRefreshing && data !== undefined}
        emptyState={
          <NoLocations
            isFiltered={view.search.trim() !== '' || openOn !== null}
            isLaterPage={page > 1}
            onClear={() => {
              setView(null);
              title.current?.focus();
            }}
            onFirstPage={goToFirstPage}
          />
        }
        error={failure}
        sorting={{
          sort: toTableSort(sort),
          // Without an order in the URL, the list is in the order of the API.
          onChange: (next) => setView({ sort: next ? fromTableSort(next) : null, trail: null }),
        }}
        pagination={{
          page,
          pageSize,
          hasMore: nextCursor !== null,
          totalItems: isPageKnown(trail) ? data?.total : undefined,
          onPageChange: goToPage,
        }}
      />
      <DeleteLocationDialog {...deletion.dialog} isOptimistic onOptimisticRemoval={onRemoval} />
    </VStack>
  );
}

/**
 * The menu that opened the dialog goes with its row, and the browser would start at the top again. So the
 * title gets the focus as soon as the row is gone, and keeps it when the row comes back (rule I5).
 */
function useFocusAfterRemoval(
  items: readonly Pick<Location, 'id'>[] | undefined,
  title: RefObject<HTMLHeadingElement | null>,
) {
  const removed = useRef<LocationId>(null);
  useEffect(() => {
    if (removed.current && !items?.some(({ id }) => id === removed.current)) {
      removed.current = null;
      title.current?.focus();
    }
  }, [items, title]);
  return (id: LocationId) => {
    removed.current = id;
  };
}

/** Tells a screen reader what a filter found. The first count is on the page it has just opened. */
function useCountAnnouncement(total: number | undefined) {
  const t = useTranslations('locations');
  const announce = useAnnounce({ hasReplace: true });
  const message = total === undefined ? '' : t('list.count', { count: total });
  useEffect(() => {
    if (message !== '') {
      announce(message);
    }
  }, [announce, message]);
}

function NoLocations({
  isFiltered,
  isLaterPage,
  onClear,
  onFirstPage,
}: {
  readonly isFiltered: boolean;
  readonly isLaterPage: boolean;
  readonly onClear: () => void;
  readonly onFirstPage: () => void;
}) {
  const t = useTranslations('locations');
  const tError = useTranslations('apiErrors');
  if (isLaterPage) {
    // Its last row was deleted.
    return (
      <EmptyState
        title={tError('invalid_cursor')}
        headingLevel={2}
        actions={<Button label={t('list.firstPage')} onClick={onFirstPage} />}
      />
    );
  }
  return isFiltered ? (
    <EmptyState
      title={t('list.noMatch')}
      description={t('list.noMatchDescription')}
      headingLevel={2}
      actions={<Button label={t('list.clearFilters')} onClick={onClear} />}
    />
  ) : (
    <EmptyState title={t('list.empty')} description={t('list.emptyDescription')} headingLevel={2} />
  );
}

/** Shown by the server too, until the browser has the address and the data. */
export function LocationsSkeleton() {
  const t = useTranslations('locations.list');
  return (
    <LoadingState label={t('loading')}>
      <Skeleton width="40%" height={32} />
      <Skeleton height={400} index={1} />
    </LoadingState>
  );
}
