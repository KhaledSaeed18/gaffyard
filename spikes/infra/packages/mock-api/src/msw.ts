import { type HttpHandler, http } from 'msw/http';
import type { Route } from './routes';

const METHODS = { GET: http.get, POST: http.post } as const;

export function toMswHandlers(routes: readonly Route[]): HttpHandler[] {
  return routes.map((route) =>
    METHODS[route.method](`*${route.path}`, ({ request }) => route.handle(request)),
  );
}
