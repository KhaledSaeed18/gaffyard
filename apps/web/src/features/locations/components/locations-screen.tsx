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
import { debounce } from 'nuqs';
import { type RefObject, useRef } from 'react';
import { useErrorRetry, useErrorText } from '@/shared/api/use-error-text';
import { can } from '@/shared/auth/can';
import { useDeleteDialog } from '@/shared/delete/use-delete-dialog';
import { usePageLocale } from '@/shared/i18n/use-page-locale';
import { localePath, routes } from '@/shared/lib/routes';
import { useCountAnnouncement } from '@/shared/list/use-count-announcement';
import { useCursorPages } from '@/shared/list/use-cursor-pages';
import { useFocusAfterRemoval } from '@/shared/list/use-focus-after-removal';
import { useSettledView } from '@/shared/list/use-settled-view';
import { useUrlState } from '@/shared/list/use-url-state';
import { locationQueries, pageSize } from '../api/location-queries';
import {
  locationListDefaults,
  locationListParams,
  locationTableSort,
} from '../model/location-list-params';
import { LocationFilters } from './location-filters';
import { useLocationColumns } from './use-location-columns';

/** Loaded with the rows, and not with the first press: a dialog that is there knows where to return the focus. */
const DeleteLocationDialog = dynamic(
  () => import('./delete-location-dialog').then((module) => module.DeleteLocationDialog),
  { ssr: false },
);

interface LocationsScreenProps {
  /** Those of the session. They shape the page; the API checks them again (doc 03, section 7). */
  readonly permissions: readonly Permission[];
}

/**
 * The list of locations. The server renders all of it but the rows, and React starts from that HTML. The
 * filters are disabled until the address is known, because a text that was typed would be lost.
 */
export function LocationsScreen({ permissions }: LocationsScreenProps) {
  const t = useTranslations('locations.list');
  const locale = usePageLocale();
  const title = useRef<HTMLHeadingElement>(null);
  const { reader, ...url } = useUrlState(locationListParams, locationListDefaults);
  const { values, setValues, isKnown } = url;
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
      <LocationFilters
        isDisabled={!isKnown}
        search={values.search}
        openOn={values.openOn}
        onSearchChange={(search) =>
          // One step back leaves the search, and not one letter of it.
          setValues({ search, trail: null }, { history: 'replace', limitUrlUpdates: debounce(300) })
        }
        onOpenOnChange={(openOn) => setValues({ openOn, trail: null })}
      />
      {reader}
      <LocationsTable permissions={permissions} title={title} url={url} />
    </VStack>
  );
}

interface LocationsTableProps extends LocationsScreenProps {
  readonly title: RefObject<HTMLHeadingElement | null>;
  readonly url: Omit<ReturnType<typeof useUrlState<typeof locationListParams>>, 'reader'>;
}

/**
 * Everything the visitor chose is in the URL. Changing the order or a filter goes to the first page,
 * because a cursor belongs to one list.
 */
function LocationsTable({
  permissions,
  title,
  url: { values: chosen, setValues: setChosen, isKnown },
}: LocationsTableProps) {
  const t = useTranslations('locations');
  const errorText = useErrorText();
  const errorRetry = useErrorRetry();
  const { view, isSettling } = useSettledView(chosen, isKnown);
  const { search, openOn, sort, trail } = view;
  const query = useQuery({
    ...locationQueries.list({ search, openOn, sort, cursor: trail.at(-1) ?? null }),
    enabled: isKnown,
  });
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
      {data && (
        <DeleteLocationDialog {...deletion.dialog} isOptimistic onOptimisticRemoval={onRemoval} />
      )}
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
