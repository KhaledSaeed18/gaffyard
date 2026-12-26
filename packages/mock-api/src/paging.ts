import '@gaffyard/contracts/zod-setup';
import { z } from 'zod';
import { ApiProblem } from './route.ts';

/** Where a row is in its list: its sort value and its id, which is unique. */
interface Place {
  readonly value: string | number;
  readonly id: string;
}

interface List<Row> {
  /** Those that the search and the filters have left. */
  readonly rows: readonly Row[];
  /** An order with a minus sign goes backwards. */
  readonly sort: string;
  readonly sortValue: (row: Row) => string | number;
  /** The search and every filter, in a fixed order. A cursor is good for the same ones only. */
  readonly filters: readonly (string | null)[];
  readonly limit: number;
  readonly cursor: string | undefined;
  /** Whose alphabet the order follows. */
  readonly locale: string;
}

/**
 * One page of a list, in the shape of `pageSchema`. It starts after the place in the cursor, also when
 * that row itself is gone.
 */
export function pageOf<Row extends { readonly id: string }>({
  rows,
  sort,
  sortValue,
  filters,
  limit,
  cursor,
  locale,
}: List<Row>) {
  const list = [sort, ...filters];
  const compare = comparator(sort.startsWith('-') ? -1 : 1, locale);
  const placeOf = (row: Row): Place => ({ value: sortValue(row), id: row.id });
  const sorted = rows.map((row) => ({ row, ...placeOf(row) })).toSorted(compare);
  const start = cursor === undefined ? undefined : readCursor(cursor, list);
  const following = start ? sorted.filter((place) => compare(place, start) > 0) : sorted;
  const items = following.slice(0, limit);
  const last = items.at(-1);
  return {
    items: items.map(({ row }) => row),
    nextCursor: last && following.length > limit ? writeCursor(list, last) : null,
    total: rows.length,
  };
}

/** By the sort value, with numbers in a text by their value, then by the id. */
function comparator(direction: 1 | -1, locale: string) {
  return (a: Place, b: Place): number => {
    const order =
      typeof a.value === 'number' && typeof b.value === 'number'
        ? a.value - b.value
        : String(a.value).localeCompare(String(b.value), locale, { numeric: true });
    return order === 0 ? compareIds(a.id, b.id) : direction * order;
  };
}

function compareIds(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

/** The list that a cursor belongs to, then the place in it. */
const cursorSchema = z.tuple([
  z.array(z.string().nullable()),
  z.union([z.string(), z.number()]),
  z.string(),
]);

function writeCursor(list: List<never>['filters'], { value, id }: Place): string {
  // `btoa` takes Latin letters only, and a name can have any.
  const bytes = new TextEncoder().encode(JSON.stringify([list, value, id]));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function readCursor(cursor: string, list: List<never>['filters']): Place {
  const content = cursorSchema.safeParse(decodeCursor(cursor));
  // A cursor of another list would point to an unrelated place in this one.
  if (!content.success || JSON.stringify(content.data[0]) !== JSON.stringify(list)) {
    throw new ApiProblem('invalid_cursor');
  }
  const [, value, id] = content.data;
  return { value, id };
}

function decodeCursor(cursor: string): unknown {
  try {
    const text = atob(cursor.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(text, (letter) => letter.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}
