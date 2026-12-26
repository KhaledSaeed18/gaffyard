import '@gaffyard/contracts/zod-setup';
import {
  type Location,
  type LocationListQuery,
  type LocationPage,
  type LocationSort,
  locationEndpoints,
  locationIdSchema,
  locationSorts,
} from '@gaffyard/contracts/location';
import { weekdaySchema } from '@gaffyard/contracts/opening-hours';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { type UtcTimestamp, utcTimestampSchema } from '@gaffyard/contracts/timestamp';
import { canDeleteLocation, isLocationNameTaken, isOpenOn } from '@gaffyard/domain/location';
import { z } from 'zod';
import { newIdBody } from './new-id.ts';
import { ApiProblem, implement, type Route } from './route.ts';
import type { Rows, Store } from './store.ts';

interface Context {
  readonly tenant: Pick<Tenant, 'id' | 'defaultLocale'>;
  readonly store: Store;
  readonly now: () => Date;
}

export function locationRoutes({ tenant, store, now }: Context): readonly Route[] {
  return implement(locationEndpoints, {
    listLocations: async ({ query }) =>
      page([...(await store.read('locations')).values()], query, tenant.defaultLocale),
    getLocation: async ({ params }) => existing(await store.read('locations'), params.locationId),
    createLocation: ({ body }) =>
      store.change('locations', (rows) => {
        assertNameIsFree(body, rows.values());
        const moment = now();
        const location: Location = {
          ...body,
          id: locationIdSchema.parse(`loc_${newIdBody(moment)}`),
          tenantId: tenant.id,
          version: 1,
          createdAt: toTimestamp(moment),
          updatedAt: toTimestamp(moment),
        };
        return { result: location, put: location };
      }),
    updateLocation: ({ params, body: { version, ...input } }) =>
      store.change('locations', (rows) => {
        const current = currentVersion(rows, params.locationId, version);
        assertNameIsFree(
          input,
          [...rows.values()].filter(({ id }) => id !== current.id),
        );
        const location: Location = {
          ...current,
          ...input,
          version: version + 1,
          updatedAt: toTimestamp(now()),
        };
        return { result: location, put: location };
      }),
    deleteLocation: ({ params, query }) =>
      store.change('locations', (rows) => {
        const { id } = currentVersion(rows, params.locationId, query.version);
        if (!canDeleteLocation(rows.size)) {
          throw new ApiProblem('last_location');
        }
        return { result: undefined, remove: id };
      }),
  });
}

function existing(rows: Rows<'locations'>, id: Location['id']): Location {
  const location = rows.get(id);
  if (!location) {
    throw new ApiProblem('location_not_found');
  }
  return location;
}

/** The record, if it is still the version that the change is based on. */
function currentVersion(rows: Rows<'locations'>, id: Location['id'], version: number): Location {
  const location = existing(rows, id);
  if (location.version !== version) {
    throw new ApiProblem('version_conflict');
  }
  return location;
}

function assertNameIsFree(
  location: Pick<Location, 'name'>,
  others: Iterable<Pick<Location, 'name'>>,
): void {
  if (isLocationNameTaken(location, others)) {
    throw new ApiProblem('location_name_taken', {
      name: [{ code: 'taken', message: 'Another location has this name' }],
    });
  }
}

function toTimestamp(moment: Date): UtcTimestamp {
  return utcTimestampSchema.parse(moment.toISOString());
}

/**
 * The list a cursor belongs to, then the place of a row in it: its sort value and its id, which is
 * unique. A page starts after it, also when that row itself is gone.
 */
const cursorSchema = z.tuple([
  z.enum(locationSorts),
  z.string(),
  weekdaySchema.nullable(),
  z.union([z.string(), z.number()]),
  z.string(),
]);

function page(
  locations: readonly Location[],
  query: LocationListQuery,
  locale: string,
): LocationPage {
  const { limit, cursor, sort, 'filter[search]': search, 'filter[openOn]': day } = query;
  const contains = (text: string) =>
    !search || text.toLocaleLowerCase(locale).includes(search.toLocaleLowerCase(locale));
  const compare = comparator(sort, locale);
  const rows = locations
    .filter(
      ({ name, address, openingHours }) =>
        (contains(name) || contains(address.city)) && (!day || isOpenOn(openingHours, day)),
    )
    .map((location): Position => [sortValue(location, sort), location.id, location])
    .toSorted(compare);
  const place = cursor === undefined ? undefined : readCursor(cursor, query);
  const following = place ? rows.filter((row) => compare(row, place) > 0) : rows;
  const items = following.slice(0, limit);
  const last = items.at(-1);
  return {
    items: items.map(([, , location]) => location),
    nextCursor: last && following.length > limit ? writeCursor(query, last) : null,
    total: rows.length,
  };
}

type Position = readonly [value: string | number, id: string, location: Location];
type Place = readonly [value: string | number, id: string, ...rest: unknown[]];

function sortValue(location: Location, sort: LocationSort): string | number {
  switch (sort) {
    case 'name':
    case '-name':
      return location.name;
    case 'city':
    case '-city':
      return location.address.city;
    case 'prepBays':
    case '-prepBays':
      return location.prepBays;
    case 'updatedAt':
    case '-updatedAt':
      return location.updatedAt;
  }
}

/** By the sort value, in the alphabet of the tenant, then by the id. */
function comparator(sort: LocationSort, locale: string) {
  const direction = sort.startsWith('-') ? -1 : 1;
  return ([a, aId]: Place, [b, bId]: Place): number => {
    const order =
      typeof a === 'number' && typeof b === 'number'
        ? a - b
        : String(a).localeCompare(String(b), locale, { numeric: true });
    return order === 0 ? compareIds(aId, bId) : direction * order;
  };
}

function compareIds(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

type List = Pick<LocationListQuery, 'sort' | 'filter[search]' | 'filter[openOn]'>;

const listOf = (list: List) =>
  [list.sort, list['filter[search]'] ?? '', list['filter[openOn]'] ?? null] as const;

function writeCursor(list: List, [value, id]: Place): string {
  // `btoa` takes Latin letters only, and a name can have any.
  const bytes = new TextEncoder().encode(JSON.stringify([...listOf(list), value, id]));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function readCursor(cursor: string, list: List): Place {
  const position = cursorSchema.safeParse(decodeCursor(cursor));
  if (!position.success) {
    throw new ApiProblem('invalid_cursor');
  }
  const [sort, search, day, value, id] = position.data;
  // A cursor of another list would point to an unrelated place in this one.
  if ([sort, search, day].some((part, index) => part !== listOf(list)[index])) {
    throw new ApiProblem('invalid_cursor');
  }
  return [value, id];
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
