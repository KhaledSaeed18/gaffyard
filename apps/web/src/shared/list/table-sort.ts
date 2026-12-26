import type { DataTableSort } from '@gaffyard/ui/DataTable';

/** What an API sorts by, such as `name | -name`, without the minus sign of the reverse order. */
export type SortKey<Sort extends string> = Exclude<Sort, `-${string}`>;

/**
 * Between the orders of an API, `-name`, and what the headers of a table show. `sorts` is the list of
 * orders in the contract, which has each key in both directions.
 */
export function tableSorting<Sort extends string>(sorts: readonly Sort[]) {
  const isKey = (sort: Sort): sort is Sort & SortKey<Sort> => !sort.startsWith('-');
  const keys = sorts.filter(isKey);
  return {
    toTable: (sort: Sort): DataTableSort<SortKey<Sort>> | undefined => {
      const key = keys.find((name) => sort === name || sort === `-${name}`);
      return key && { key, direction: sort === key ? 'ascending' : 'descending' };
    },
    /** Null when no header is chosen, which is the order that the API has by itself. */
    fromTable: (shown: DataTableSort<SortKey<Sort>> | undefined): Sort | null => {
      const wanted = shown && (shown.direction === 'descending' ? `-${shown.key}` : shown.key);
      return sorts.find((sort) => sort === wanted) ?? null;
    },
  };
}
