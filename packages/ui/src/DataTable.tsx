'use client';

import { Pagination } from '@astryxdesign/core/Pagination';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/Stack';
import { type ColumnWidth, Table, useTableSortable } from '@astryxdesign/core/Table';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import * as stylex from '@stylexjs/stylex';
import type { ReactElement, ReactNode } from 'react';
import { ErrorState, type ErrorStateProps } from './ErrorState';
import { useAnnouncedStatus } from './use-announced-status';

const styles = stylex.create({
  frame: { position: 'relative' },
  // On top of the table, so that nothing moves when it comes and goes.
  refreshing: { insetBlockStart: 0, insetInline: 0, position: 'absolute' },
});

export interface DataTableColumn<Row> {
  /** Identifies the column, and is its name in `sort`. */
  readonly key: string;
  readonly header: string;
  /** For a column whose cells explain themselves, such as one of buttons. Screen readers still read it. */
  readonly isHeaderHidden?: boolean;
  /** From `proportional()` or `pixel()` of the Astryx Table. */
  readonly width?: ColumnWidth;
  /** `end` for numbers and amounts. */
  readonly align?: 'start' | 'center' | 'end';
  readonly isSortable?: boolean;
  readonly renderCell: (row: Row) => ReactNode;
}

export interface DataTableSort {
  readonly key: string;
  readonly direction: 'ascending' | 'descending';
}

export interface DataTableProps<Row> {
  /** Accessible name of the table: `Locations`. */
  label: string;
  columns: readonly DataTableColumn<Row>[];
  /** One page of rows, sorted and filtered by the server. `undefined` until the first answer. */
  rows: readonly Row[] | undefined;
  getRowId: (row: Row) => string;
  /** Read out and shown while rows load: `Loading locations`. */
  loadingLabel: string;
  /** An `EmptyState` that says why there are no rows, and what to do about it. */
  emptyState: ReactElement;
  /** While other rows are on their way and the old ones stay visible. */
  isRefreshing?: boolean;
  /** Takes the place of the table when there are no rows yet, and stands above them otherwise. */
  error?: ErrorStateProps;
  /** Sort order of `rows`, and what a header button changes. Without it no column can be sorted. */
  sorting?: {
    readonly sort: DataTableSort | undefined;
    readonly onChange: (sort: DataTableSort | undefined) => void;
  };
  /** For cursor pagination: only the page before and the page after can be reached. */
  pagination?: {
    /** Counted from 1. */
    readonly page: number;
    readonly pageSize: number;
    readonly hasMore: boolean;
    /** Rows on all pages, when the server knows it. */
    readonly totalItems?: number;
    readonly onPageChange: (page: number) => void;
  };
}

/** A row of the Astryx table. Without `row` it is a placeholder. */
interface TableItem<Row> extends Record<string, unknown> {
  readonly id: string;
  readonly row?: Row;
}

const placeholders = Array.from({ length: 5 }, (_, index) => ({ id: `placeholder-${index}` }));
const noRows: readonly never[] = [];

/**
 * The table of every list: rows, and the states loading, empty, error and stale. It keeps no state of
 * its own, because sort and page live in the URL and the server applies them.
 *
 * Responsive contract: columns share the width down to their minimum. Below the sum of the minimums the
 * table scrolls sideways in a region of its own, never the page.
 */
export function DataTable<Row>({
  label,
  columns,
  rows,
  getRowId,
  loadingLabel,
  emptyState,
  isRefreshing = false,
  error,
  sorting,
  pagination,
}: DataTableProps<Row>) {
  const isLoading = rows === undefined && !error;
  useAnnouncedStatus(isLoading || isRefreshing ? loadingLabel : undefined);
  const sort = sorting?.sort;
  const sortable = useTableSortable<TableItem<Row>>({
    sort: sort ? [{ sortKey: sort.key, direction: sort.direction }] : [],
    onSortChange: ([next]) =>
      sorting?.onChange(next && { key: next.sortKey, direction: next.direction }),
  });

  if (error && !rows) {
    return <ErrorState {...error} />;
  }
  const items: TableItem<Row>[] = isLoading
    ? placeholders
    : (rows ?? noRows).map((row) => ({ id: getRowId(row), row }));
  const { page = 1, pageSize = 1, hasMore = false, totalItems } = pagination ?? {};
  return (
    <VStack gap={3}>
      {error ? <ErrorState {...error} /> : null}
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
          aria-busy={isLoading || isRefreshing}
          data={items}
          idKey="id"
          columns={columns.map(({ header, isHeaderHidden, isSortable, renderCell, ...column }) => ({
            ...column,
            header: isHeaderHidden ? <VisuallyHidden>{header}</VisuallyHidden> : header,
            sortable: sorting !== undefined && isSortable === true,
            renderCell: ({ row }) =>
              row === undefined ? <Skeleton height="1lh" /> : renderCell(row),
          }))}
          emptyState={emptyState}
          {...(sorting ? { plugins: { sortable } } : {})}
          {...(pagination ? { rowIndexStart: (page - 1) * pageSize + 1 } : {})}
          {...(totalItems === undefined ? {} : { rowCount: totalItems })}
        />
      </VStack>
      {pagination && (page > 1 || hasMore) ? (
        <Pagination
          variant="count"
          page={page}
          pageSize={pageSize}
          onChange={pagination.onPageChange}
          {...(totalItems === undefined ? { hasMore } : { totalItems })}
        />
      ) : null}
    </VStack>
  );
}
