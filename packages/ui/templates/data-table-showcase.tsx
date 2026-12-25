'use client';

import { EmptyState } from '@astryxdesign/core/EmptyState';
import { proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import type { Money as MoneyValue } from '@gaffyard/contracts/money';
import { DataTable, type DataTableColumn, type DataTableSort } from '@gaffyard/ui/DataTable';
import { Money } from '@gaffyard/ui/Money';
import { StatusBadge } from '@gaffyard/ui/StatusBadge';
import { useState } from 'react';

interface Location {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly isOpen: boolean;
  readonly stockValue: MoneyValue;
}

type SortKey = 'name' | 'city';

const locations: readonly Location[] = [
  {
    id: 'loc_1',
    name: 'Main warehouse',
    city: 'Los Angeles',
    isOpen: true,
    stockValue: { amount: 184_250_000, currency: 'USD' },
  },
  {
    id: 'loc_2',
    name: 'Burbank counter',
    city: 'Burbank',
    isOpen: true,
    stockValue: { amount: 21_990_000, currency: 'USD' },
  },
  {
    id: 'loc_3',
    name: 'Overflow storage',
    city: 'Long Beach',
    isOpen: false,
    stockValue: { amount: 6_475_050, currency: 'USD' },
  },
  {
    id: 'loc_4',
    name: 'Service workshop',
    city: 'Glendale',
    isOpen: true,
    stockValue: { amount: 3_120_000, currency: 'USD' },
  },
  {
    id: 'loc_5',
    name: 'Desert depot',
    city: 'Palmdale',
    isOpen: false,
    stockValue: { amount: 1_845_000, currency: 'USD' },
  },
];

const pageSize = 3;

/** Stands in for the API, which sorts and pages. Its cursor is opaque: a page only hands it back. */
function listLocations(sort: DataTableSort<SortKey> | undefined, cursor: string | undefined) {
  const sorted = sort
    ? locations.toSorted((a, b) => {
        const order = a[sort.key] < b[sort.key] ? -1 : 1;
        return sort.direction === 'ascending' ? order : -order;
      })
    : locations;
  const start = Number(cursor ?? 0);
  const end = start + pageSize;
  return {
    rows: sorted.slice(start, end),
    nextCursor: end < sorted.length ? String(end) : undefined,
    total: sorted.length,
  };
}

const columns: readonly DataTableColumn<Location, SortKey>[] = [
  {
    key: 'name',
    header: 'Name',
    width: proportional(2, { minWidth: 160 }),
    sortKey: 'name',
    renderCell: ({ name }) => <Text weight="medium">{name}</Text>,
  },
  {
    key: 'city',
    header: 'City',
    sortKey: 'city',
    renderCell: ({ city }) => <Text>{city}</Text>,
  },
  {
    key: 'status',
    header: 'Status',
    renderCell: ({ isOpen }) => (
      <StatusBadge variant={isOpen ? 'success' : 'neutral'} label={isOpen ? 'Open' : 'Closed'} />
    ),
  },
  {
    key: 'stockValue',
    header: 'Stock value',
    align: 'end',
    renderCell: ({ stockValue }) => <Money value={stockValue} locale="en-US" />,
  },
];

/**
 * In a page, this state is in the URL and the rows come from a query. It has the cursors of the pages up
 * to the current one, because a cursor leads forward only: the way back is the list without its end.
 */
export default function DataTableShowcase() {
  const [{ sort, cursors }, setView] = useState<{
    readonly sort: DataTableSort<SortKey> | undefined;
    readonly cursors: readonly string[];
  }>({ sort: { key: 'name', direction: 'ascending' }, cursors: [] });
  const { rows, nextCursor, total } = listLocations(sort, cursors.at(-1));
  const page = cursors.length + 1;
  return (
    <DataTable
      label="Locations"
      columns={columns}
      rows={rows}
      getRowId={({ id }) => id}
      loadingLabel="Loading locations"
      emptyState={<EmptyState title="No locations yet" headingLevel={2} isCompact />}
      sorting={{
        sort,
        // Another order has other pages, so the list starts again.
        onChange: (next) => setView({ sort: next, cursors: [] }),
      }}
      pagination={{
        page,
        pageSize,
        hasMore: nextCursor !== undefined,
        totalItems: total,
        onPageChange: (next) =>
          setView({
            sort,
            cursors: next > page && nextCursor ? [...cursors, nextCursor] : cursors.slice(0, -1),
          }),
      }}
    />
  );
}
