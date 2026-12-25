'use client';

import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack, Stack } from '@astryxdesign/core/Stack';
import { Table } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import type { Location } from '@spike/contracts/locations';
import { Money } from '@spike/ui/components/Money';
import { useQuery } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import { locationQueries } from '../api/locations';
import { locationSearchParams } from '../model/search-params';
import { CreateLocationForm } from './create-location-form';
import { LocationsSkeleton } from './locations-skeleton';

const columns = [
  { key: 'name', header: 'Name' },
  { key: 'code', header: 'Code' },
  {
    key: 'dailyRate',
    header: 'Daily rate',
    renderCell: (location: Location) => <Money value={location.dailyRate} />,
  },
];

export function LocationsScreen() {
  const [{ limit, sort, cursor }, setParams] = useQueryStates(locationSearchParams);
  const locations = useQuery(
    locationQueries.list({ limit, sort, ...(cursor !== null && { cursor }) }),
  );

  if (locations.isPending) return <LocationsSkeleton />;
  if (locations.isError) return <Banner status="error" title={locations.error.message} />;
  const { items, nextCursor, total } = locations.data;

  return (
    <Stack gap={4}>
      <HStack gap={2}>
        <Button
          label={sort === 'name' ? 'Sort Z to A' : 'Sort A to Z'}
          onClick={() => setParams({ sort: sort === 'name' ? '-name' : 'name', cursor: null })}
        />
        <Button
          label="First page"
          isDisabled={cursor === null}
          onClick={() => setParams({ cursor: null })}
        />
        <Button
          label="Next page"
          isDisabled={nextCursor === null}
          onClick={() => setParams({ cursor: nextCursor })}
        />
        <Text>{total} locations</Text>
      </HStack>
      <Table data={items} columns={columns} idKey="id" />
      <CreateLocationForm />
    </Stack>
  );
}
