import { locationSorts } from '@gaffyard/contracts/location';
import { weekdaySchema } from '@gaffyard/contracts/opening-hours';
import { parseAsArrayOf, parseAsString, parseAsStringLiteral } from 'nuqs';

/** The list in the URL (rule D4). A value that is not in the list counts as not there. */
export const locationListParams = {
  search: parseAsString.withDefault(''),
  openOn: parseAsStringLiteral(weekdaySchema.options),
  sort: parseAsStringLiteral(locationSorts).withDefault('name'),
  /**
   * The cursors of the pages after the first one, up to the one on show. An answer only says what comes
   * next, so this is also the way back (DEC-44).
   */
  trail: parseAsArrayOf(parseAsString).withDefault([]),
};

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
