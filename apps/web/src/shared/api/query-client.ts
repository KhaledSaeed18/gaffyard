import { environmentManager, QueryClient } from '@tanstack/react-query';
import { type ApiError, isTransient } from './api-error';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
  }
}

/** How long an answer counts as current. Short-lived data such as availability sets less for itself. */
const staleTimeMs = 30_000;
const maxRetries = 2;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: staleTimeMs,
        // An error that comes again shows at once. TanStack Query waits between the other tries.
        retry: (failures, error) => failures < maxRetries && isTransient(error),
        // Without a network, a request fails and shows its error state. By default it would wait.
        networkMode: 'always',
      },
      mutations: { networkMode: 'always' },
    },
  });
}

let browserClient: QueryClient | undefined;

/** One client for the life of the page in a browser, and one for each request on the server. */
export function getQueryClient(): QueryClient {
  if (environmentManager.isServer()) {
    return createQueryClient();
  }
  browserClient ??= createQueryClient();
  return browserClient;
}
