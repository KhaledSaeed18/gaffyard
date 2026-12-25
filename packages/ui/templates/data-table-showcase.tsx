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
];

const columns: readonly DataTableColumn<Location>[] = [
  {
    key: 'name',
    header: 'Name',
    width: proportional(2, { minWidth: 160 }),
    isSortable: true,
    renderCell: ({ name }) => <Text weight="medium">{name}</Text>,
  },
  {
    key: 'city',
    header: 'City',
    isSortable: true,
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

/** In a page, sort and page are in the URL, and the rows come from a query. */
export default function DataTableShowcase() {
  const [sort, setSort] = useState<DataTableSort | undefined>({
    key: 'name',
    direction: 'ascending',
  });
  const [page, setPage] = useState(1);
  return (
    <DataTable
      label="Locations"
      columns={columns}
      rows={locations}
      getRowId={({ id }) => id}
      loadingLabel="Loading locations"
      emptyState={<EmptyState title="No locations yet" isCompact />}
      sorting={{ sort, onChange: setSort }}
      pagination={{ page, pageSize: 3, hasMore: page < 3, totalItems: 8, onPageChange: setPage }}
    />
  );
}
