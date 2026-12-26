import { type LocationSort, locationSorts } from '@gaffyard/contracts/location';
import type { DataTableSort } from '@gaffyard/ui/DataTable';

/** What the API sorts by, without the minus sign of the reverse order. */
export type LocationSortKey = Exclude<LocationSort, `-${string}`>;

const sortKeys = locationSorts.filter((sort): sort is LocationSortKey => !sort.startsWith('-'));

/** The sort of the API, `-name`, as the headers of the table show it. */
export function toTableSort(sort: LocationSort): DataTableSort<LocationSortKey> | undefined {
  const key = sortKeys.find((name) => sort === name || sort === `-${name}`);
  return key && { key, direction: sort === key ? 'ascending' : 'descending' };
}

export function fromTableSort({ key, direction }: DataTableSort<LocationSortKey>): LocationSort {
  return direction === 'descending' ? `-${key}` : key;
}
