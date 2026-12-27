import { locationSorts } from '@gaffyard/contracts/location';
import { weekdaySchema } from '@gaffyard/contracts/opening-hours';
import { createLoader, parseAsString, parseAsStringLiteral } from 'nuqs';
import { tableSorting } from '@/shared/list/table-sort';
import { parseAsTrail } from '@/shared/list/trail';

/** The list in the URL (rule D4). A value that is not in the contract counts as not there. */
export const locationListParams = {
  search: parseAsString.withDefault(''),
  openOn: parseAsStringLiteral(weekdaySchema.options),
  sort: parseAsStringLiteral(locationSorts).withDefault('name'),
  trail: parseAsTrail,
};

/** The list of an address without a query. */
export const locationListDefaults = createLoader(locationListParams)('');

export const locationTableSort = tableSorting(locationSorts);
