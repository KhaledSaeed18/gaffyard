'use client';

import { Pagination } from '@astryxdesign/core/Pagination';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/Stack';
import { type ColumnWidth, proportional, Table, useTableSortable } from '@astryxdesign/core/Table';
import { spacingVars } from '@astryxdesign/core/theme/tokens.stylex';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import * as stylex from '@stylexjs/stylex';
import { type ReactElement, type ReactNode, useDeferredValue } from 'react';
import { ErrorState, type ErrorStateProps } from './ErrorState';
import { useAnnouncedStatus } from './use-announced-status';
import { useKeptFocus } from './use-kept-focus';

const styles = stylex.create({
  // The room of the progress bar is always there, so nothing moves when it comes and goes.
  frame: { paddingBlockStart: spacingVars['--spacing-2'], position: 'relative' },
  // One pulse for each row is enough. One for each cell holds up a slow phone when they start and when the
  // rows take their place (DEC-56).
  still: { animationName: 'none' },
  refreshing: { insetBlockStart: 0, insetInline: 0, position: 'absolute' },
});

export interface DataTableColumn<Row, SortKey extends string = never> {
  readonly key: string;
  readonly header: string;
  /** For a column whose cells explain themselves, such as one of buttons. Screen readers still read it. */
  readonly isHeaderHidden?: boolean | undefined;
  /** From `proportional()` or `pixel()` of the Astryx Table. Equal shares of at least 140 px when left out. */
  readonly width?: ColumnWidth | undefined;
  /** `end` for numbers and amounts. */
  readonly align?: 'start' | 'center' | 'end' | undefined;
  /** What the server calls the order by this column. Without it the column cannot be sorted. */
  readonly sortKey?: SortKey | undefined;
  readonly renderCell: (row: Row) => ReactNode;
}

export interface DataTableSort<SortKey extends string> {
  readonly key: SortKey;
  readonly direction: 'ascending' | 'descending';
}

export interface DataTableProps<Row, SortKey extends string = never> {
  /** Accessible name of the table: `Locations`. */
  label: string;
  columns: readonly DataTableColumn<Row, NoInfer<SortKey>>[];
  /** One page of rows, sorted and filtered by the server. `undefined` until the first answer. */
  rows: readonly Row[] | undefined;
  getRowId: (row: Row) => string;
  /** Read out while rows load: `Loading locations`. */
  loadingLabel: string;
  /** An `EmptyState` that says why there are no rows, and what to do about it. */
  emptyState: ReactElement;
  /** While other rows are on their way and the old ones stay visible. */
  isRefreshing?: boolean | undefined;
  /** Takes the place of the table when there are no rows yet, and stands above them otherwise. */
  error?: ErrorStateProps | undefined;
  /** Order of `rows`, and what a header button changes. Without it no column can be sorted. */
  sorting?:
    | {
        readonly sort: DataTableSort<SortKey> | undefined;
        readonly onChange: (sort: DataTableSort<SortKey> | undefined) => void;
      }
    | undefined;
  /** For cursor pagination: only the page before and the page after can be reached. */
  pagination?:
    | {
        /** Counted from 1. */
        readonly page: number;
        readonly pageSize: number;
        /** Whether the server sent a cursor for the page after this one. */
        readonly hasMore: boolean;
        /**
         * Rows on all pages, when the server knows it. For the text `11–20 of 27` only, which is left out
         * when it cannot be true.
         */
        readonly totalItems?: number | undefined;
        /** Gets the page before or the page after. Not called while rows load. */
        readonly onPageChange: (page: number) => void;
      }
    | undefined;
}

/** A row of the Astryx table. Without `row` it is a placeholder. */
interface TableItem<Row> extends Record<string, unknown> {
  readonly id: string;
  readonly row?: Row;
}

type Paging = NonNullable<DataTableProps<never>['pagination']>;

/**
 * Whether the page number, the rows and the total can be true together. A cursor stays at its row when
 * rows in front of it come or go, so the third page can start at row 17. Nobody knows where it is then:
 * the cursor says whether there is a next page, and no text says which rows these are. Old rows belong
 * to another page than the number, and nobody can press a button meanwhile.
 */
function isInPlace({ page, pageSize, hasMore, totalItems }: Paging, rows: number, isBusy: boolean) {
  if (totalItems === undefined) {
    return true;
  }
  const before = (page - 1) * pageSize;
  if (isBusy) {
    return before < totalItems;
  }
  return hasMore ? before + pageSize < totalItems : before + rows === totalItems;
}

/** About as wide as a longer word with the padding of a cell, so that words stay in one piece. */
const defaultWidth = proportional(1, { minWidth: 140 });
const defaultPlaceholders = 5;
/** More would be below the end of the screen. */
const mostPlaceholders = 10;

function placeholders(count: number) {
  return Array.from({ length: Math.min(count, mostPlaceholders) }, (_, index) => ({
    id: `placeholder-${index}`,
  }));
}

/**
 * The table of every list: rows, and the states loading, empty, error and stale. It keeps no state of
 * its own, because sort and position live in the URL and the server applies them.
 *
 * Responsive contract: columns share the width down to their minimum. Below the sum of the minimums the
 * table scrolls sideways in a region of its own, never the page.
 */
export function DataTable<Row, SortKey extends string = never>({
  label,
  columns,
  rows: loadedRows,
  getRowId,
  loadingLabel,
  emptyState,
  isRefreshing = false,
  error,
  sorting,
  pagination,
}: DataTableProps<Row, SortKey>) {
  // The first rows are many components at once. As a deferred value React draws them in small steps, and
  // the page answers in between. Later rows take the place of others and come at once (DEC-56).
  const hasRows = useDeferredValue(loadedRows !== undefined);
  const rows = hasRows ? loadedRows : undefined;
  const isLoading = rows === undefined && !error;
  const isBusy = isLoading || isRefreshing;
  useAnnouncedStatus(isBusy ? loadingLabel : undefined);
  const keptFocus = useKeptFocus();
  const sort = sorting?.sort;
  const sortable = useTableSortable<TableItem<Row>>({
    sort: sort ? [{ sortKey: sort.key, direction: sort.direction }] : [],
    onSortChange: ([next]) => {
      const key = columns.find(({ sortKey }) => sortKey === next?.sortKey)?.sortKey;
      sorting?.onChange(next && key ? { key, direction: next.direction } : undefined);
    },
  });

  const items: TableItem<Row>[] = rows
    ? rows.map((row) => ({ id: getRowId(row), row }))
    : placeholders(pagination?.pageSize ?? defaultPlaceholders);
  // Never a count without the rows that it is about.
  const isKnownPlace = pagination && rows ? isInPlace(pagination, rows.length, isBusy) : false;
  const totalItems = isKnownPlace ? pagination?.totalItems : undefined;
  return (
    <VStack gap={3} role="group" aria-label={label} {...keptFocus}>
      {error ? <ErrorState {...error} /> : null}
      {error && !rows ? null : (
        <VStack xstyle={styles.frame}>
          {isRefreshing ? (
            <ProgressBar
              label={loadingLabel}
              isLabelHidden
              isIndeterminate
              xstyle={styles.refreshing}
            />
          ) : null}
          <Table<TableItem<Row>>
            aria-label={label}
            aria-busy={isBusy}
            data={items}
            idKey="id"
            columns={columns.map(
              ({ header, isHeaderHidden, sortKey, renderCell, width, align, key }, index) => ({
                key,
                width: width ?? defaultWidth,
                ...(align ? { align } : {}),
                header: isHeaderHidden ? <VisuallyHidden>{header}</VisuallyHidden> : header,
                sortable: sorting && sortKey ? { sortKey } : false,
                renderCell: ({ row }) =>
                  row === undefined ? (
                    <Skeleton height="1lh" xstyle={index > 0 && styles.still} />
                  ) : (
                    renderCell(row)
                  ),
              }),
            )}
            emptyState={emptyState}
            {...(sorting ? { plugins: { sortable } } : {})}
            {...(pagination && isKnownPlace
              ? { rowIndexStart: (pagination.page - 1) * pagination.pageSize + 1 }
              : {})}
            {...(totalItems === undefined ? {} : { rowCount: totalItems })}
          />
        </VStack>
      )}
      {pagination ? (
        // Always there, so that the focus stays on the button that was pressed.
        <Pagination
          variant="count"
          page={pagination.page}
          pageSize={pagination.pageSize}
          onChange={pagination.onPageChange}
          isDisabled={isBusy}
          // With a total, Astryx decides by it whether there is a next page. Both agree here.
          {...(totalItems === undefined ? { hasMore: pagination.hasMore } : { totalItems })}
        />
      ) : null}
    </VStack>
  );
}
