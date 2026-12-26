'use client';

import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { VStack } from '@astryxdesign/core/Stack';
import type { Location } from '@gaffyard/contracts/location';
import type { Permission } from '@gaffyard/contracts/permission';
import { DataTable } from '@gaffyard/ui/DataTable';
import { PageHeader } from '@gaffyard/ui/PageHeader';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { debounce, useQueryStates } from 'nuqs';
import { type RefObject, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { useErrorRetry, useErrorText } from '@/shared/api/use-error-text';
import { can } from '@/shared/auth/can';
import { useDeleteDialog } from '@/shared/delete/use-delete-dialog';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';
import { useCountAnnouncement } from '@/shared/list/use-count-announcement';
import { useCursorPages } from '@/shared/list/use-cursor-pages';
import { useFocusAfterRemoval } from '@/shared/list/use-focus-after-removal';
import { useSettledView } from '@/shared/list/use-settled-view';
import { locationQueries, pageSize } from '../api/location-queries';
import { locationListParams, locationTableSort } from '../model/location-list-params';
import { LocationFilters, type LocationFiltersValue } from './location-filters';
import { useLocationColumns } from './use-location-columns';

/** Loaded after the page, but not with the first press: a dialog that is there knows where to return the focus. */
const DeleteLocationDialog = dynamic(
  () => import('./delete-location-dialog').then((module) => module.DeleteLocationDialog),
  { ssr: false },
);

interface LocationsScreenProps {
  /** Those of the session. They shape the page; the API checks them again (doc 03, section 7). */
  readonly permissions: readonly Permission[];
}

/**
 * The list of locations. The server renders the title and the filters. Only the table waits for the
 * address, which the browser alone knows, and it is the only part inside `Suspense`: React replaces what
 * is in there when it starts, and a title that is painted again counts as painted late (DEC-56).
 */
export function LocationsScreen({ permissions }: LocationsScreenProps) {
  const t = useTranslations('locations.list');
  const locale = usePageLocale();
  const title = useRef<HTMLHeadingElement>(null);
  const [filters, setFilters] = useState<LocationFiltersValue | null>(null);
  return (
    <VStack gap={4}>
      <PageHeader
        ref={title}
        title={t('title')}
        actions={
          can(permissions, 'location.create') && (
            <Button
              label={t('add')}
              variant="primary"
              href={localePath(locale, routes.newLocation)}
            />
          )
        }
      />
      <LocationFilters filters={filters} />
      <Suspense fallback={<LoadingTable permissions={permissions} />}>
        <LocationsTable permissions={permissions} title={title} onFiltersChange={setFilters} />
      </Suspense>
    </VStack>
  );
}

/** What the server sends. As high as the first page, so that nothing moves when the rows come. */
function LoadingTable({ permissions }: LocationsScreenProps) {
  const t = useTranslations('locations.list');
  const columns = useLocationColumns({ permissions, onDelete: () => undefined });
  return (
    <DataTable
      label={t('title')}
      columns={columns}
      rows={undefined}
      getRowId={({ id }) => id}
      loadingLabel={t('loading')}
      emptyState={<EmptyState title={t('empty')} headingLevel={2} />}
      sorting={{
        sort: locationTableSort.toTable(locationListParams.sort.defaultValue),
        onChange: () => undefined,
      }}
      pagination={{ page: 1, pageSize, hasMore: false, onPageChange: () => undefined }}
    />
  );
}

interface LocationsTableProps extends LocationsScreenProps {
  readonly title: RefObject<HTMLHeadingElement | null>;
  /** The filters are above `Suspense`, and what is in the address is known only here. */
  readonly onFiltersChange: (filters: LocationFiltersValue) => void;
}

/**
 * Everything the visitor chose is in the URL. Changing the order or a filter goes to the first page,
 * because a cursor belongs to one list.
 */
function LocationsTable({ permissions, title, onFiltersChange }: LocationsTableProps) {
  const t = useTranslations('locations');
  const errorText = useErrorText();
  const errorRetry = useErrorRetry();
  const [chosen, setChosen] = useQueryStates(locationListParams, { history: 'push' });
  // Before the browser paints, so that a letter is in the field as soon as it is typed.
  useLayoutEffect(() => {
    onFiltersChange({
      search: chosen.search,
      openOn: chosen.openOn,
      onSearchChange: (search) =>
        // One step back leaves the search, and not one letter of it.
        setChosen({ search, trail: null }, { history: 'replace', limitUrlUpdates: debounce(300) }),
      onOpenOnChange: (openOn) => setChosen({ openOn, trail: null }),
    });
  }, [chosen.search, chosen.openOn, onFiltersChange, setChosen]);

  const { view, isSettling } = useSettledView(chosen);
  const { search, openOn, sort, trail } = view;
  const query = useQuery(
    locationQueries.list({ search, openOn, sort, cursor: trail.at(-1) ?? null }),
  );
  const { data, error, isPlaceholderData } = query;
  // The list on show is still the one before the last change.
  const isRefreshing = isPlaceholderData || isSettling;
  const deletion = useDeleteDialog<Location>();
  const columns = useLocationColumns({ permissions, onDelete: deletion.open });
  const onRemoval = useFocusAfterRemoval(data?.items, title);
  const total = isPlaceholderData ? undefined : data?.total;
  useCountAnnouncement(total === undefined ? '' : t('list.count', { count: total }));
  const { isBeyondEnd, pagination } = useCursorPages({
    pageSize,
    trail,
    setTrail: (next, options) => setChosen({ trail: next }, options),
    answer: data,
    isCurrent: !isRefreshing && !error,
  });

  const retry =
    error?.code === 'invalid_cursor'
      ? {
          label: t('list.firstPage'),
          onRetry: () => {
            setChosen({ trail: null });
            title.current?.focus();
          },
        }
      : { label: t('retry'), onRetry: () => query.refetch(), isPending: query.isFetching };
  const failure = error
    ? {
        title: t(data ? 'list.refreshError' : 'list.loadError'),
        description: errorText(error),
        retry: errorRetry(error, retry),
      }
    : undefined;
  // An empty list says why it is empty, which the list before the new filters cannot know.
  const isUnexplained = data?.items.length === 0 && (isRefreshing || isBeyondEnd);

  return (
    <>
      <DataTable
        label={t('list.title')}
        columns={columns}
        rows={isUnexplained ? undefined : data?.items}
        getRowId={({ id }) => id}
        loadingLabel={t('list.loading')}
        isRefreshing={isRefreshing && data !== undefined}
        emptyState={
          <NoLocations
            isFiltered={search.trim() !== '' || openOn !== null}
            onClear={() => {
              // The order stays: it hides nothing.
              setChosen({ search: null, openOn: null, trail: null });
              title.current?.focus();
            }}
          />
        }
        error={failure}
        sorting={{
          sort: locationTableSort.toTable(sort),
          // Without an order in the URL, the list is in the order of the API.
          onChange: (next) => setChosen({ sort: locationTableSort.fromTable(next), trail: null }),
        }}
        pagination={pagination}
      />
      <DeleteLocationDialog {...deletion.dialog} isOptimistic onOptimisticRemoval={onRemoval} />
    </>
  );
}

function NoLocations({
  isFiltered,
  onClear,
}: {
  readonly isFiltered: boolean;
  readonly onClear: () => void;
}) {
  const t = useTranslations('locations.list');
  return isFiltered ? (
    <EmptyState
      title={t('noMatch')}
      description={t('noMatchDescription')}
      headingLevel={2}
      actions={<Button label={t('clearFilters')} onClick={onClear} />}
    />
  ) : (
    <EmptyState title={t('empty')} description={t('emptyDescription')} headingLevel={2} />
  );
}
