'use client';

import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { DataTable, type DataTableColumn } from '@gaffyard/ui/DataTable';

interface Location {
  readonly id: string;
  readonly name: string;
  readonly city: string;
}

const locations: readonly Location[] = [
  { id: 'loc_1', name: 'Main warehouse', city: 'Los Angeles' },
  { id: 'loc_2', name: 'Burbank counter', city: 'Burbank' },
];

const columns: readonly DataTableColumn<Location>[] = [
  { key: 'name', header: 'Name', renderCell: ({ name }) => <Text>{name}</Text> },
  { key: 'city', header: 'City', renderCell: ({ city }) => <Text>{city}</Text> },
];

const table = {
  columns,
  getRowId: ({ id }: Location) => id,
  loadingLabel: 'Loading locations',
  emptyState: (
    <EmptyState
      title="No location matches the filters"
      description="Remove a filter to see more."
      headingLevel={2}
      actions={<Button label="Clear filters" />}
      isCompact
    />
  ),
};

/** Loading, stale, failed with the old rows, failed without rows, and empty. */
export default function DataTableStates() {
  const error = {
    title: 'Locations could not be loaded',
    retry: { label: 'Try again', onRetry: () => undefined },
  };
  return (
    <VStack gap={6}>
      <DataTable {...table} label="Loading" rows={undefined} />
      <DataTable {...table} label="Loading other rows" rows={locations} isRefreshing />
      <DataTable {...table} label="Failed to load other rows" rows={locations} error={error} />
      <DataTable {...table} label="Failed to load" rows={undefined} error={error} />
      <DataTable {...table} label="Nothing found" rows={[]} />
    </VStack>
  );
}
