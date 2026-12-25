import {
  createLocationSchema,
  type LocationPage,
  listLocationsQuerySchema,
} from '@spike/contracts/locations';
import { problemResponse, validationProblem } from './problem';
import type { Store } from './store';

export type RequestHandler = (request: Request) => Promise<Response>;

export function listLocations(store: Store): RequestHandler {
  return async (request) => {
    const query = listLocationsQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!query.success) return validationProblem(query.error);
    const { limit, sort, cursor } = query.data;
    const direction = sort === '-name' ? -1 : 1;
    const sorted = [...store.locations()].sort((a, b) => direction * a.name.localeCompare(b.name));
    const start = cursor === undefined ? 0 : sorted.findIndex((l) => l.id === cursor) + 1;
    if (cursor !== undefined && start === 0) {
      return problemResponse({ title: 'Unknown cursor', status: 400, code: 'invalid_cursor' });
    }
    const items = sorted.slice(start, start + limit);
    const last = items.at(-1);
    const hasMore = start + limit < sorted.length;
    const page: LocationPage = {
      items,
      nextCursor: hasMore && last ? last.id : null,
      total: sorted.length,
    };
    return Response.json(page);
  };
}

export function createLocation(store: Store): RequestHandler {
  return async (request) => {
    const body: unknown = await request.json().catch(() => undefined);
    const input = createLocationSchema.safeParse(body);
    if (!input.success) return validationProblem(input.error);
    if (store.locations().some((l) => l.code === input.data.code)) {
      return problemResponse({
        title: 'Location code is taken',
        status: 409,
        code: 'location_code_taken',
        fieldErrors: { code: [`Code ${input.data.code} is already used by another location`] },
      });
    }
    return Response.json(store.insert(input.data), { status: 201 });
  };
}
