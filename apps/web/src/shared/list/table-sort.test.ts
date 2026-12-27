import { expect, it } from 'vitest';
import { tableSorting } from './table-sort';

const sorts = ['name', '-name', 'city', '-city'] as const;
const { toTable, fromTable } = tableSorting(sorts);

it.each(sorts)('shows %s in the table and reads it back', (sort) => {
  const shown = toTable(sort);
  expect(shown?.direction).toBe(sort.startsWith('-') ? 'descending' : 'ascending');
  expect(fromTable(shown)).toBe(sort);
  expect(fromTable(undefined)).toBeNull();
});
