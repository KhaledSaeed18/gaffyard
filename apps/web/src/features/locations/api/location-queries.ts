import {
  type Location,
  type LocationId,
  type LocationInput,
  type LocationPage,
  type LocationSort,
  locationEndpoints,
  locationLimits,
} from '@gaffyard/contracts/location';
import type { Weekday } from '@gaffyard/contracts/opening-hours';
import { keepPreviousData, mutationOptions, queryOptions } from '@tanstack/react-query';
import { callApi } from '@/shared/api/api-client';

/** What the visitor chose for the list. It is in the URL (rule D4). */
export interface LocationListView {
  readonly search: string;
  readonly openOn: Weekday | null;
  readonly sort: LocationSort;
  /** Null for the first page. */
  readonly cursor: string | null;
}

export const pageSize = 10;

/** From the general to the particular, so that a prefix finds all lists. */
const keys = {
  lists: ['locations', 'list'],
  list: (view: LocationListView) => ['locations', 'list', view],
  detail: (id: LocationId) => ['locations', 'detail', id],
  /** Of the mutation, to count those that are on their way. */
  remove: ['locations', 'remove'],
} as const;

export const locationQueries = {
  list: ({ search, openOn, sort, cursor }: LocationListView) => {
    // The same list for the same request, whatever spaces were typed.
    const view = { search: search.trim().slice(0, locationLimits.name), openOn, sort, cursor };
    return queryOptions({
      queryKey: keys.list(view),
      queryFn: ({ signal }) =>
        callApi(locationEndpoints.listLocations, {
          query: {
            limit: String(pageSize),
            sort,
            ...(cursor && { cursor }),
            ...(view.search && { 'filter[search]': view.search }),
            ...(openOn && { 'filter[openOn]': openOn }),
          },
          signal,
        }),
      placeholderData: keepPreviousData,
    });
  },
  detail: (locationId: LocationId) =>
    queryOptions({
      queryKey: keys.detail(locationId),
      queryFn: ({ signal }) =>
        callApi(locationEndpoints.getLocation, { params: { locationId }, signal }),
    }),
};

/** Each says what it makes out of date (rule D3). */
export const locationMutations = {
  create: () =>
    mutationOptions({
      mutationFn: (input: LocationInput) =>
        callApi(locationEndpoints.createLocation, { body: input }),
      onSuccess: (location, _input, _result, { client }) => {
        client.setQueryData(keys.detail(location.id), location);
        return client.invalidateQueries({ queryKey: keys.lists });
      },
    }),
  update: ({ id, version }: Pick<Location, 'id' | 'version'>) =>
    mutationOptions({
      mutationFn: (input: LocationInput) =>
        callApi(locationEndpoints.updateLocation, {
          params: { locationId: id },
          body: { ...input, version },
        }),
      onSuccess: (location, _input, _result, { client }) => {
        client.setQueryData(keys.detail(id), location);
        return client.invalidateQueries({ queryKey: keys.lists });
      },
    }),
  /**
   * The row leaves every list at once, and comes back to them when the API refuses. Several can be on
   * their way at the same time, so each one touches its own row only.
   */
  remove: () =>
    mutationOptions({
      mutationKey: keys.remove,
      mutationFn: ({ id, version }: Pick<Location, 'id' | 'version'>) =>
        callApi(locationEndpoints.deleteLocation, {
          params: { locationId: id },
          query: { version: String(version) },
        }),
      onMutate: async ({ id }, { client }) => {
        // An answer that is on its way still has the row.
        await client.cancelQueries({ queryKey: keys.lists });
        const pages = client.getQueriesData<LocationPage>({ queryKey: keys.lists });
        for (const [key, page] of pages) {
          client.setQueryData(key, page && withoutRow(page, id));
        }
        return { pages };
      },
      onSuccess: (_data, { id }, _result, { client }) => {
        // Not loaded again: a page that still shows the location would say that it does not exist.
        client.invalidateQueries({ queryKey: keys.detail(id), refetchType: 'none' });
      },
      onError: (_error, { id }, result, { client }) => {
        for (const [key, before] of result?.pages ?? []) {
          client.setQueryData<LocationPage>(
            key,
            (page) => page && before && withRow(page, id, before),
          );
        }
        // Somebody else may have changed the location, or deleted it.
        client.invalidateQueries({ queryKey: keys.detail(id) });
      },
      onSettled: (_data, _error, _location, _result, { client }) => {
        // The answer to an earlier one would bring back the row of one that is still on its way.
        if (client.isMutating({ mutationKey: keys.remove }) === 1) {
          client.invalidateQueries({ queryKey: keys.lists });
        }
      },
    }),
};

function withoutRow(page: LocationPage, id: LocationId): LocationPage {
  const items = page.items.filter((location) => location.id !== id);
  return items.length === page.items.length ? page : withItems(page, items);
}

/** Puts the row back in front of the first one that came after it and is still there. */
function withRow(page: LocationPage, id: LocationId, before: LocationPage): LocationPage {
  const index = before.items.findIndex((location) => location.id === id);
  const [row, ...later] = index < 0 ? [] : before.items.slice(index);
  if (!row || page.items.some((location) => location.id === id)) {
    return page;
  }
  const laterIds = new Set(later.map((location) => location.id));
  const next = page.items.findIndex((location) => laterIds.has(location.id));
  return withItems(page, page.items.toSpliced(next < 0 ? page.items.length : next, 0, row));
}

function withItems(page: LocationPage, items: LocationPage['items']): LocationPage {
  const difference = items.length - page.items.length;
  return {
    ...page,
    items,
    ...(page.total !== undefined && { total: page.total + difference }),
  };
}
