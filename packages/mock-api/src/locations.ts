import {
  type Location,
  type LocationListQuery,
  type LocationPage,
  type LocationSort,
  locationEndpoints,
  locationIdSchema,
} from '@gaffyard/contracts/location';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { type UtcTimestamp, utcTimestampSchema } from '@gaffyard/contracts/timestamp';
import {
  canDeleteLocation,
  isLocationNameTaken,
  isOpenOn,
  nameKey,
} from '@gaffyard/domain/location';
import { newIdBody } from './new-id.ts';
import { pageOf } from './paging.ts';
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

function page(
  locations: readonly Location[],
  query: LocationListQuery,
  locale: string,
): LocationPage {
  const { limit, cursor, sort, 'filter[search]': search = '', 'filter[openOn]': day } = query;
  // As two names are compared, so a name that is refused as taken is also found.
  const wanted = nameKey(search);
  const contains = (text: string) => nameKey(text).includes(wanted);
  return pageOf({
    rows: locations.filter(
      ({ name, address, openingHours }) =>
        (contains(name) || contains(address.city)) && (!day || isOpenOn(openingHours, day)),
    ),
    sort,
    sortValue: (location) => sortValue(location, sort),
    filters: [search, day ?? null],
    limit,
    cursor,
    locale,
  });
}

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
