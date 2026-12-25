import { locationPageSchema, locationSchema } from '@spike/contracts/locations';
import { problemSchema } from '@spike/contracts/problem';
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { toMswHandlers } from './msw';
import { createRoutes } from './routes';
import { createStore } from './store';

const store = createStore();
const server = setupServer(...toMswHandlers(createRoutes(store)));
const url = 'https://api.test/api/v1/locations';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => store.reset());
afterAll(() => server.close());

describe('GET /locations', () => {
  it('walks every page with the cursor', async () => {
    const names: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor === null ? '' : `&cursor=${cursor}`;
      const response = await fetch(`${url}?limit=5${query}`);
      const page = locationPageSchema.parse(await response.json());
      names.push(...page.items.map((l) => l.name));
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(names).toHaveLength(12);
    expect(new Set(names).size).toBe(12);
  });

  it('answers 422 problem details for a bad limit', async () => {
    const response = await fetch(`${url}?limit=0`);
    expect(response.status).toBe(422);
    expect(response.headers.get('content-type')).toBe('application/problem+json');
    expect(problemSchema.parse(await response.json()).fieldErrors).toHaveProperty('limit');
  });
});

describe('POST /locations', () => {
  const post = (body: unknown) => fetch(url, { method: 'POST', body: JSON.stringify(body) });

  it('creates a location', async () => {
    const response = await post({ name: 'Port Said', code: 'PSD' });
    expect(response.status).toBe(201);
    expect(locationSchema.parse(await response.json()).name).toBe('Port Said');
  });

  it('answers 409 with a field error for a taken code', async () => {
    const response = await post({ name: 'Cairo East', code: 'CAI' });
    expect(response.status).toBe(409);
    const problem = problemSchema.parse(await response.json());
    expect(problem.code).toBe('location_code_taken');
    expect(problem.fieldErrors).toHaveProperty('code');
  });
});
