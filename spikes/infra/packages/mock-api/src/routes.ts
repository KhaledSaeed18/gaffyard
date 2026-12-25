import { createLocation, listLocations, type RequestHandler } from './locations';
import { problemResponse } from './problem';
import type { Store } from './store';

export interface Route {
  readonly method: 'GET' | 'POST';
  /** Path below the origin, in `URLPattern`/MSW syntax. */
  readonly path: string;
  readonly handle: RequestHandler;
}

export function createRoutes(store: Store): readonly Route[] {
  return [
    { method: 'GET', path: '/api/v1/locations', handle: listLocations(store) },
    { method: 'POST', path: '/api/v1/locations', handle: createLocation(store) },
  ];
}

/** Dispatches one request without MSW; used by the Next.js catch-all Route Handler. */
export async function dispatch(routes: readonly Route[], request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  const route = routes.find((r) => r.method === request.method && r.path === pathname);
  if (route) return route.handle(request);
  return problemResponse({ title: 'Not found', status: 404, code: 'route_not_found' });
}
