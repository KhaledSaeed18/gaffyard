import { apiPrefix } from '@gaffyard/contracts/endpoint';
import type { Permission } from '@gaffyard/contracts/permission';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { type MockBehaviour, normalBehaviour } from './behaviour.ts';
import { locationRoutes } from './locations.ts';
import { problemResponse } from './problem-response.ts';
import { ApiProblem, type Route } from './route.ts';
import type { Store } from './store.ts';

interface MockApiOptions {
  /** The tenant of the session. It is given, because the records of all tenants stay on the server. */
  readonly tenant: Pick<Tenant, 'id' | 'defaultLocale'>;
  readonly store: Store;
  /** Those of the session at the moment of a request. */
  readonly permissions: () => readonly Permission[];
  readonly behaviour?: () => MockBehaviour;
  readonly now?: () => Date;
}

/** The API of one tenant as a function from `Request` to `Response`, the same for every host (DEC-23). */
export type MockApi = (request: Request) => Promise<Response>;

export function createMockApi({
  tenant,
  store,
  permissions,
  behaviour = () => normalBehaviour,
  now = () => new Date(),
}: MockApiOptions): MockApi {
  const routes = locationRoutes({ tenant, store, now });
  return async (request) => {
    const { latencyMs, isOffline, failures } = behaviour();
    if (latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, latencyMs));
    }
    if (isOffline) {
      return Response.error();
    }
    const found = findRoute(routes, request);
    if (!found) {
      return problemResponse('route_not_found');
    }
    const { route, params } = found;
    const failure = failures[route.name];
    if (failure) {
      return problemResponse(failure);
    }
    if (!permissions().includes(route.permission)) {
      return problemResponse('forbidden');
    }
    return answer(route, request, params);
  };
}

function findRoute(routes: readonly Route[], { method, url }: Request) {
  const { pathname } = new URL(url);
  const path = pathname.startsWith(`${apiPrefix}/`) ? pathname.slice(apiPrefix.length) : '';
  for (const route of routes) {
    const params = route.method === method ? route.match(path) : null;
    if (params) {
      return { route, params };
    }
  }
  return undefined;
}

async function answer(
  route: Route,
  request: Request,
  params: Readonly<Record<string, string>>,
): Promise<Response> {
  try {
    return await route.answer(request, params);
  } catch (error) {
    if (error instanceof ApiProblem) {
      return problemResponse(error.code, { fieldErrors: error.fieldErrors });
    }
    // As on a real server, the client learns only the id, and the log has the rest under the same id.
    const correlationId = crypto.randomUUID();
    console.error(`${route.name} failed (${correlationId})`, error);
    return problemResponse('internal_error', { correlationId });
  }
}
