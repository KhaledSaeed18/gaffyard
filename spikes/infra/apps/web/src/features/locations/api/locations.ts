import {
  type CreateLocation,
  type ListLocationsQuery,
  locationPageSchema,
  locationSchema,
} from '@spike/contracts/locations';
import { keepPreviousData, mutationOptions, queryOptions } from '@tanstack/react-query';
import { apiClient } from '@/shared/api/api-client';

const locationKeys = {
  all: ['locations'] as const,
  list: (query: ListLocationsQuery) => [...locationKeys.all, 'list', query] as const,
};

export const locationQueries = {
  list: (query: ListLocationsQuery) =>
    queryOptions({
      queryKey: locationKeys.list(query),
      queryFn: ({ signal }) => {
        const params = new URLSearchParams({ limit: String(query.limit), sort: query.sort });
        if (query.cursor !== undefined) params.set('cursor', query.cursor);
        return apiClient(locationPageSchema, `/locations?${params}`, { signal });
      },
      placeholderData: keepPreviousData,
    }),
};

export const locationMutations = {
  create: () =>
    mutationOptions({
      mutationKey: [...locationKeys.all, 'create'],
      mutationFn: (input: CreateLocation) =>
        apiClient(locationSchema, '/locations', { method: 'POST', body: JSON.stringify(input) }),
      onSuccess: (_data, _input, _result, context) =>
        context.client.invalidateQueries({ queryKey: locationKeys.all }),
    }),
};
