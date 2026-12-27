import type { ApiProblemCode } from '@gaffyard/contracts/error-code';
import { type LocationInput, locationEndpoints } from '@gaffyard/contracts/location';
import { type Permission, permissionSchema } from '@gaffyard/contracts/permission';
import { problemSchema } from '@gaffyard/contracts/problem';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type MockBehaviour, normalBehaviour } from './behaviour.ts';
import { createMockApi } from './mock-api.ts';
import { createSeed } from './seed.ts';
import { createMemoryStore, type Store } from './store.ts';
import { tenants } from './tenants.ts';

const tenantOf = (slug: string): Tenant => {
  const tenant = tenants.find((candidate) => candidate.slug === slug);
  if (!tenant) {
    throw new Error(`There is no demo tenant called ${slug}`);
  }
  return tenant;
};
const northlight = tenantOf('northlight');
const sahra = tenantOf('sahra');

interface Options {
  tenant?: Tenant;
  store?: Store;
  permissions?: readonly Permission[];
  behaviour?: Partial<MockBehaviour>;
}

const now = new Date('2026-06-01T09:30:00.000Z');
const { listLocations, getLocation } = locationEndpoints;

function start({
  tenant = northlight,
  store = createMemoryStore(createSeed(tenant)),
  permissions = permissionSchema.options,
  behaviour = {},
}: Options = {}) {
  const api = createMockApi({
    tenant,
    store,
    permissions: () => permissions,
    behaviour: () => ({ ...normalBehaviour, ...behaviour }),
    now: () => now,
  });
  const send = (method: string, path: string, body?: unknown) =>
    api(
      new Request(`https://house.example${path}`, {
        method,
        ...(body !== undefined && {
          body: JSON.stringify(body),
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }),
      }),
    );
  const list = async (query = '') =>
    listLocations.answer.parse(await (await send('GET', `/api/v1/locations${query}`)).json());
  return { send, list };
}

async function expectProblem(response: Response, status: number, code: ApiProblemCode) {
  expect(response.status).toBe(status);
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  const problem = problemSchema.parse(await response.json());
  expect(problem).toMatchObject({ status, code, correlationId: expect.any(String) });
  return problem;
}

const day = { opens: '08:00', closes: '18:00' };
const input: LocationInput = {
  name: 'Riverside',
  address: { street: '5 Market Row', city: 'Riverside', region: 'CA', postalCode: '92501' },
  openingHours: {
    monday: day,
    tuesday: day,
    wednesday: day,
    thursday: day,
    friday: day,
    saturday: null,
    sunday: null,
  },
  prepBays: 3,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the list', () => {
  it('goes through every location once, page by page', async () => {
    const { list } = start();
    const names: string[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const page = await list(`?limit=10${cursor && `&cursor=${encodeURIComponent(cursor)}`}`);
      expect(page.total).toBe(27);
      names.push(...page.items.map(({ name }) => name));
      cursor = page.nextCursor;
    }
    expect(names).toHaveLength(27);
    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b, 'en')));
  });

  it.each(['name', 'city', 'prepBays', 'updatedAt'])('reverses the order of %s', async (sort) => {
    const { list } = start();
    const key = (page: Awaited<ReturnType<typeof list>>) =>
      page.items.map(({ name, address, prepBays, updatedAt }) => {
        return { name, city: address.city, prepBays, updatedAt }[sort];
      });
    const ascending = key(await list(`?limit=100&sort=${sort}`));
    expect(key(await list(`?limit=100&sort=-${sort}`))).toEqual(ascending.toReversed());
    expect(ascending.at(0)).not.toBe(ascending.at(-1));
  });

  it('pages through equal sort values without a gap', async () => {
    const { list } = start();
    const ids = new Set<string>();
    let cursor: string | null = '';
    while (cursor !== null) {
      const page = await list(`?limit=2&sort=-prepBays${cursor && `&cursor=${cursor}`}`);
      for (const { id } of page.items) {
        ids.add(id);
      }
      cursor = page.nextCursor;
    }
    expect(ids.size).toBe(27);
  });

  it('ends with a page that is exactly full', async () => {
    const { list } = start();
    expect(await list('?limit=27')).toMatchObject({ nextCursor: null, total: 27 });
    const first = await list('?limit=26');
    const last = await list(`?limit=1&cursor=${first.nextCursor}`);
    expect(last).toMatchObject({ items: [expect.anything()], nextCursor: null });
  });

  it('continues after a row that was deleted', async () => {
    const { list, send } = start();
    const [first, second] = [await list('?limit=3'), await list('?limit=4')];
    const last = first.items.at(-1);
    await send('DELETE', `/api/v1/locations/${last?.id}?version=${last?.version}`);
    const next = await list(`?limit=1&cursor=${first.nextCursor}`);
    expect(next.items[0]?.id).toBe(second.items[3]?.id);
  });

  it('finds a part of a name or a city, in any case', async () => {
    const { list } = start();
    const page = await list('?filter[search]=BURB');
    expect(page.items.map(({ name }) => name)).toEqual(['Burbank Main']);
    expect((await list('?filter[search]=los%20angeles')).total).toBeGreaterThan(3);
    expect((await list('?filter[search]=los%20%20Angeles')).total).toBeGreaterThan(3);
    expect(await list('?filter[search]=nowhere')).toEqual({
      items: [],
      nextCursor: null,
      total: 0,
    });
  });

  it('keeps those that are open on a day', async () => {
    const { items } = await start().list('?limit=100&filter[openOn]=sunday');
    expect(items.length).toBeGreaterThan(0);
    expect(items.every(({ openingHours }) => openingHours.sunday)).toBe(true);
  });

  it('works with Arabic names, also in a cursor', async () => {
    const { list } = start({ tenant: sahra });
    const first = await list('?limit=10');
    const second = await list(`?limit=10&cursor=${first.nextCursor}`);
    expect(new Set([...first.items, ...second.items].map(({ id }) => id)).size).toBe(20);
    expect((await list(`?filter[search]=${encodeURIComponent('العين')}`)).total).toBe(1);
  });

  it.each([
    ['another order', { sort: '-name' }],
    ['another search', { 'filter[search]': 'santa' }],
    ['no search', { 'filter[search]': '' }],
    ['another day', { 'filter[openOn]': 'sunday' }],
  ])('rejects a cursor in a list with %s', async (_case, change) => {
    const { list, send } = start();
    const view = { limit: '2', sort: 'name', 'filter[search]': 'an', 'filter[openOn]': 'friday' };
    const { nextCursor } = await list(`?${new URLSearchParams(view)}`);
    const cursor = String(nextCursor);
    expect((await list(`?${new URLSearchParams({ ...view, cursor })}`)).items).toHaveLength(2);
    const query = new URLSearchParams({ ...view, ...change, cursor });
    await expectProblem(await send('GET', `/api/v1/locations?${query}`), 400, 'invalid_cursor');
  });

  it.each(['abc', '%', btoa('["name"]')])('rejects the made-up cursor %s', async (cursor) => {
    const query = new URLSearchParams({ cursor });
    const response = await start().send('GET', `/api/v1/locations?${query}`);
    await expectProblem(response, 400, 'invalid_cursor');
  });

  it.each(['limit=0', 'sort=street', 'limit=5&limit=6'])('rejects the query %s', async (query) => {
    const response = await start().send('GET', `/api/v1/locations?${query}`);
    await expectProblem(response, 400, 'invalid_request');
  });
});

describe('one location', () => {
  it('is created, read, changed and deleted', async () => {
    const { send, list } = start();
    const created = await send('POST', '/api/v1/locations', { ...input, name: ' Riverside ' });
    expect(created.status).toBe(201);
    const location = getLocation.answer.parse(await created.json());
    expect(location).toMatchObject({
      ...input,
      tenantId: 'ten_northlight',
      version: 1,
      createdAt: now.toISOString(),
    });

    const path = `/api/v1/locations/${location.id}`;
    expect(await (await send('GET', path)).json()).toEqual(location);

    const changed = await send('PUT', path, { ...input, prepBays: 9, version: 1 });
    expect(changed.status).toBe(200);
    expect(await changed.json()).toEqual({ ...location, prepBays: 9, version: 2 });

    const deleted = await send('DELETE', `${path}?version=2`);
    expect([deleted.status, await deleted.text()]).toEqual([204, '']);
    await expectProblem(await send('GET', path), 404, 'location_not_found');
    expect((await list()).total).toBe(27);
  });

  it('is rejected with the errors of its fields', async () => {
    const response = await start().send('POST', '/api/v1/locations', {
      ...input,
      name: '',
      openingHours: { ...input.openingHours, monday: { opens: '18:00', closes: '08:00' } },
    });
    const { fieldErrors } = await expectProblem(response, 422, 'validation_failed');
    expect(fieldErrors).toMatchObject({
      name: [{ code: 'required' }],
      'openingHours.monday.closes': [{ code: 'closes_before_opens' }],
    });
  });

  it('cannot take the name of another, but keeps its own', async () => {
    const { send, list } = start();
    const [first, second] = (await list()).items;
    const taken = await send('POST', '/api/v1/locations', { ...input, name: second?.name });
    const { fieldErrors } = await expectProblem(taken, 409, 'location_name_taken');
    expect(fieldErrors).toMatchObject({ name: [{ code: 'taken' }] });

    const path = `/api/v1/locations/${first?.id}`;
    const change = { ...input, version: first?.version };
    const renamed = await send('PUT', path, { ...change, name: second?.name.toUpperCase() });
    await expectProblem(renamed, 409, 'location_name_taken');
    expect((await send('PUT', path, { ...change, name: first?.name })).status).toBe(200);
  });

  it('cannot be changed or deleted from an old version', async () => {
    const { send, list } = start();
    const [location] = (await list()).items;
    const path = `/api/v1/locations/${location?.id}`;
    const change = { ...input, version: location?.version };
    expect((await send('PUT', path, change)).status).toBe(200);
    await expectProblem(await send('PUT', path, change), 409, 'version_conflict');
    const deletion = await send('DELETE', `${path}?version=${location?.version}`);
    await expectProblem(deletion, 409, 'version_conflict');
  });

  it('cannot be deleted when it is the last', async () => {
    const { locations } = createSeed(northlight);
    const store = createMemoryStore({ locations: locations.slice(0, 1) });
    const { send } = start({ store });
    const [only] = locations;
    const response = await send('DELETE', `/api/v1/locations/${only?.id}?version=${only?.version}`);
    await expectProblem(response, 409, 'last_location');
  });

  it('is not found for an unknown id, and not looked for with a malformed one', async () => {
    const { send } = start();
    const unknown = '/api/v1/locations/loc_unknown';
    await expectProblem(await send('GET', unknown), 404, 'location_not_found');
    await expectProblem(await send('DELETE', `${unknown}?version=1`), 404, 'location_not_found');
    await expectProblem(await send('GET', '/api/v1/locations/1'), 400, 'invalid_request');
  });
});

describe('another tenant', () => {
  it('cannot read, change or delete a location by its id', async () => {
    const [own] = createSeed(northlight).locations;
    const { send, list } = start({ tenant: sahra });
    const path = `/api/v1/locations/${own?.id}`;
    const { version } = own ?? {};
    await expectProblem(await send('GET', path), 404, 'location_not_found');
    await expectProblem(await send('PUT', path, { ...input, version }), 404, 'location_not_found');
    await expectProblem(
      await send('DELETE', `${path}?version=${version}`),
      404,
      'location_not_found',
    );
    expect((await list()).total).toBe(26);
  });
});

describe('the server', () => {
  const spaces = (bytes: number) => JSON.stringify(input).padEnd(bytes);
  const json = 'application/json';

  it.each([
    ['is not JSON', '{', json, 400, 'invalid_request'],
    ['says that it is a text', spaces(0), 'text/plain', 415, 'unsupported_media_type'],
    ['does not say what it is', new Uint8Array([123, 125]), '', 415, 'unsupported_media_type'],
    ['has 100,001 bytes', spaces(100_001), json, 413, 'payload_too_large'],
    [
      'has 100,001 bytes in fewer letters',
      `"${'ع'.repeat(50_000)}"`,
      json,
      413,
      'payload_too_large',
    ],
  ] as const)('rejects a body that %s', async (_case, body, mediaType, status, code) => {
    await expectProblem(await post(body, mediaType), status, code);
  });

  it('takes a body of 100,000 bytes, with every letter in one piece', async () => {
    const name = 'ع'.repeat(40);
    const body = JSON.stringify({ ...input, name }).padEnd(100_000 - 40);
    expect(new TextEncoder().encode(body)).toHaveLength(100_000);
    const bytes = new TextEncoder().encode(body);
    // The first letter of the name is cut in half between two chunks.
    const middle = bytes.indexOf(0xd8) + 1;
    const chunks = [bytes.slice(0, middle), bytes.slice(middle)];
    const stream = new ReadableStream({
      pull: (controller) => {
        const chunk = chunks.shift();
        chunk ? controller.enqueue(chunk) : controller.close();
      },
    });
    const response = await post(stream, json);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ name });
  });

  async function post(body: BodyInit, mediaType: string) {
    const store = createMemoryStore(createSeed(northlight));
    const permissions = () => permissionSchema.options;
    const api = createMockApi({ tenant: northlight, store, permissions });
    // Node.js needs it for a stream, and the types of the browser do not know it.
    const stream = { duplex: 'half' };
    const headers = { 'Content-Type': mediaType };
    const init = { method: 'POST', body, headers, ...stream };
    return api(new Request('https://house.example/api/v1/locations', init));
  }

  it.each([
    ['GET', '/api/v1/unknown'],
    ['PATCH', '/api/v1/locations'],
    ['GET', '/api/v2/locations'],
    ['GET', '/api/v1'],
    ['GET', '/api/v1/locations/loc_1/more'],
  ])('has no endpoint for %s %s', async (method, path) => {
    await expectProblem(await start().send(method, path), 404, 'route_not_found');
  });

  it.each([
    ['GET', '', 'location.read'],
    ['GET', '/loc_1', 'location.read'],
    ['POST', '', 'location.create'],
    ['PUT', '/loc_1', 'location.update'],
    ['DELETE', '/loc_1', 'location.delete'],
  ])('needs the permission for %s /locations%s', async (method, path, permission) => {
    const others = permissionSchema.options.filter((option) => option !== permission);
    const { send } = start({ permissions: others });
    await expectProblem(await send(method, `/api/v1/locations${path}`), 403, 'forbidden');
  });

  it('never sends an answer that leaves the contract', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const seed = createSeed(northlight);
    const drifted = createMemoryStore({
      locations: seed.locations.map((location) => ({ ...location, prepBays: 0.5 })),
    });
    const { send } = start({ store: drifted });
    const answer = await send('GET', '/api/v1/locations');
    const { correlationId } = await expectProblem(answer, 500, 'internal_error');
    // The visitor sees this id, and support looks for it in the log.
    expect(log).toHaveBeenCalledExactlyOnceWith(
      `listLocations failed (${correlationId})`,
      expect.any(Error),
    );
  });

  it('finds a name however it was typed, as it refuses it when it is taken', async () => {
    const { send, list } = start();
    const composed = 'Café Studio';
    const typed = 'cafe\u0301  studio';
    await send('POST', '/api/v1/locations', { ...input, name: composed });
    const found = await list(`?filter[search]=${encodeURIComponent(typed)}`);
    expect(found.items.map(({ name }) => name)).toEqual([composed]);
    const again = await send('POST', '/api/v1/locations', { ...input, name: typed });
    await expectProblem(again, 409, 'location_name_taken');
  });

  it('goes back to the seed on a reset', async () => {
    const store = createMemoryStore(createSeed(northlight));
    const { send, list } = start({ store });
    await send('POST', '/api/v1/locations', input);
    expect((await list()).total).toBe(28);
    await store.reset();
    expect((await list()).total).toBe(27);
  });
});

describe('the behaviour', () => {
  it('fails one endpoint and changes nothing', async () => {
    const { send, list } = start({ behaviour: { failures: { createLocation: 'internal_error' } } });
    await expectProblem(await send('POST', '/api/v1/locations', input), 500, 'internal_error');
    expect((await list()).total).toBe(27);
  });

  it('can be offline', async () => {
    const response = await start({ behaviour: { isOffline: true } }).send(
      'GET',
      '/api/v1/locations',
    );
    expect(response.type).toBe('error');
  });

  it('can be slow', async () => {
    vi.useFakeTimers();
    let isAnswered = false;
    const answer = start({ behaviour: { latencyMs: 500 } })
      .send('GET', '/api/v1/locations')
      .then(() => {
        isAnswered = true;
      });
    await vi.advanceTimersByTimeAsync(499);
    expect(isAnswered).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await answer;
    vi.useRealTimers();
    expect(isAnswered).toBe(true);
  });
});
