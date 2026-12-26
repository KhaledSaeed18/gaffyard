import { cursorSchema } from '@gaffyard/contracts/pagination';
import { createParser, parseAsArrayOf } from 'nuqs';

const parseAsCursor = createParser({
  // The API refuses such a cursor, so it counts as not there: `?trail=,` has none.
  parse: (text) => cursorSchema.safeParse(text).data ?? null,
  serialize: (cursor: string) => cursor,
});

/**
 * The position in a list, in the URL (rule D4): the cursors of the pages after the first one, up to the
 * one on show. An answer only says what comes next, so this is also the way back (DEC-44).
 */
export const parseAsTrail = parseAsArrayOf(parseAsCursor).withDefault([]);

/**
 * A server refuses an address of about 16 kB, and the browser sends it up to three times in one request
 * (DEC-44). Beyond this many pages the oldest cursors are dropped, so the way back leads from there to
 * the first page.
 */
const maxTrail = 10;

/** False when cursors were dropped, so that nobody knows which page this is. */
export function isPageKnown(trail: readonly string[]): boolean {
  return trail.length < maxTrail;
}

export function trailTo(nextCursor: string, trail: readonly string[]): string[] {
  return [...trail, nextCursor].slice(-maxTrail);
}
