import { locationSorts } from '@gaffyard/contracts/location';
import { expect, it } from 'vitest';
import { fromTableSort, toTableSort } from './table-sort';

it.each(locationSorts)('shows %s in the table and reads it back', (sort) => {
  const shown = toTableSort(sort);
  expect(shown?.direction).toBe(sort.startsWith('-') ? 'descending' : 'ascending');
  expect(shown && fromTableSort(shown)).toBe(sort);
});
