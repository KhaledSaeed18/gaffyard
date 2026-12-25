import { locationSorts } from '@spike/contracts/locations';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

export const locationSearchParams = {
  limit: parseAsInteger.withDefault(5),
  sort: parseAsStringLiteral(locationSorts).withDefault('name'),
  cursor: parseAsString,
};
