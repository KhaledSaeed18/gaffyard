import type { Endpoint } from '@gaffyard/contracts/endpoint';
import { apiProblem } from '@gaffyard/contracts/error-code';
import { locationEndpoints, locationIdSchema } from '@gaffyard/contracts/location';
import { createMockApi } from '@gaffyard/mock-api/mock-api';
import { createSeed } from '@gaffyard/mock-api/seed';
import { createMemoryStore } from '@gaffyard/mock-api/store';
import { tenants } from '@gaffyard/mock-api/tenants';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callApi } from './api-client';
import { ApiError, isTransient } from './api-error';
import { demoPermissions } from './mock/demo-permissions';

// The worker needs a browser. Here the requests go to the mock API directly.
vi.mock('./mock/mock-host', () => ({ mockApiReady: async () => undefined }));

const [tenant] = tenants;
if (!tenant) {
  throw new Error('The demo tenants are gone');
}
const seed = createSeed(tenant);
const { listLocations, getLocation, updateLocation, deleteLocation } = locationEndpoints;
const locationId = locationIdSchema.parse('loc_a');

const send = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  send.mockReset();
  vi.stubGlobal('fetch', send);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const failureOf = async (call: Promise<unknown>): Promise<unknown> =>
  call.then(
    () => undefined,
    (error) => error,
  );

describe('callApi', () => {
  it('speaks the language of the mock API', async () => {
    const api = createMockApi({
      tenant,
      store: createMemoryStore(seed),
      permissions: () => demoPermissions,
    });
    send.mockImplementation((path, init) => api(new Request(`https://house.example${path}`, init)));
    const query = { limit: '1', 'filter[search]': 'burbank & co' };
    expect(await callApi(listLocations, { query })).toMatchObject({ total: 0 });
    const { items } = await callApi(listLocations, { query: { 'filter[search]': 'burbank' } });
    const [location] = items;
    if (!location) {
      throw new Error('The seed has no Burbank');
    }
    const params = { locationId: location.id };
    const {
      id: _id,
      tenantId: _tenant,
      createdAt: _created,
      updatedAt: _updated,
      ...body
    } = location;
    const changed = await callApi(updateLocation, { params, body: { ...body, prepBays: 7 } });
    expect(changed).toMatchObject({ prepBays: 7, version: location.version + 1 });
    const version = String(changed.version);
    expect(await callApi(deleteLocation, { params, query: { version } })).toBeUndefined();
    expect(await failureOf(callApi(getLocation, { params }))).toMatchObject({
      name: 'ApiError',
      code: 'location_not_found',
      status: 404,
      correlationId: expect.any(String),
    });
  });

  it('puts the parameters into the path and leaves out what is undefined', async () => {
    send.mockResolvedValue(Response.json({ items: [], nextCursor: null }));
    await callApi(listLocations, { query: { cursor: undefined, sort: '-name' } });
    expect(send.mock.lastCall?.[0]).toBe('/api/v1/locations?sort=-name');
    send.mockResolvedValue(new Response(null, { status: 204 }));
    await callApi(deleteLocation, { params: { locationId }, query: { version: '2' } });
    expect(send.mock.lastCall).toMatchObject([
      '/api/v1/locations/loc_a?version=2',
      { method: 'DELETE' },
    ]);
  });

  it('keeps the errors of the fields', async () => {
    const fieldErrors = { name: [{ code: 'taken', message: 'Taken' }] };
    send.mockResolvedValue(
      Response.json(apiProblem('location_name_taken', { fieldErrors }), { status: 409 }),
    );
    const error = await failureOf(callApi(getLocation, { params: { locationId } }));
    expect(error).toMatchObject({ code: 'location_name_taken', fieldErrors });
  });

  it('fails as a network error when there is no answer', async () => {
    const cause = new TypeError('Failed to fetch');
    send.mockRejectedValue(cause);
    const error = await failureOf(callApi(getLocation, { params: { locationId } }));
    expect(error).toMatchObject({ code: 'network_error', status: undefined, cause });
  });

  it('gives up on an answer that does not come', async () => {
    const timeout = new AbortController();
    const start = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    send.mockImplementation(
      (_path, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const { signal } = new AbortController();
    const failure = failureOf(callApi(getLocation, { params: { locationId }, signal }));
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    timeout.abort();
    expect(await failure).toMatchObject({ code: 'network_error' });
    expect(start).toHaveBeenCalledExactlyOnceWith(30_000);
    start.mockRestore();
  });

  const problem = (status: number, code: string) =>
    Response.json({ title: 'New', status, code, correlationId: 'c1' }, { status });

  it.each([
    ['is a page of a network', () => new Response('<html>'), 'network_error', true],
    ['is a page of a proxy', () => new Response('Bad', { status: 502 }), 'internal_error', true],
    ['is no problem', () => Response.json({}, { status: 500 }), 'internal_error', true],
    ['has a new code of a failure', () => problem(503, 'maintenance'), 'internal_error', true],
    ['asks for a sign-in', () => new Response('', { status: 401 }), 'unauthenticated', false],
    [
      'is that of a proxy with a limit',
      () => new Response('', { status: 413 }),
      'payload_too_large',
      false,
    ],
    [
      'refuses the format',
      () => new Response('', { status: 415 }),
      'unsupported_media_type',
      false,
    ],
    ['asks for patience', () => new Response('', { status: 429 }), 'rate_limited', false],
    ['is another object', () => Response.json({ id: 'loc_a' }), 'unexpected_answer', false],
    ['has a new code', () => problem(418, 'teapot'), 'unexpected_answer', false],
  ])('knows what to do when the answer %s', async (_case, answer, code, isWorthARetry) => {
    const response = answer();
    send.mockResolvedValue(response);
    const error = await failureOf(callApi(getLocation, { params: { locationId } }));
    expect(error).toMatchObject({ name: 'ApiError', code, status: response.status });
    expect(error instanceof ApiError && isTransient(error)).toBe(isWorthARetry);
  });

  it('keeps the reference of a code it does not know', async () => {
    send.mockResolvedValue(problem(503, 'maintenance'));
    const error = await failureOf(callApi(getLocation, { params: { locationId } }));
    expect(error).toMatchObject({ correlationId: 'c1' });
  });

  const withParameters = Object.entries<Endpoint>(locationEndpoints).filter(([, { path }]) =>
    path.includes('{'),
  );

  it.each(withParameters)('sends no %s without its parameter', async (_name, endpoint) => {
    for (const params of [{}, { locationId: '' }]) {
      const error = await failureOf(callApi(endpoint, { params, body: {} }));
      expect(error).toMatchObject({ message: expect.stringContaining('locationId') });
    }
    expect(send).not.toHaveBeenCalled();
  });

  it('has endpoints with a parameter to check', () => {
    expect(withParameters.length).toBeGreaterThan(2);
  });

  it('gives back the reason of an abort, which is no error of the API', async () => {
    const controller = new AbortController();
    send.mockImplementation(async () => {
      controller.abort();
      throw new Error('aborted');
    });
    const { signal } = controller;
    const error = await failureOf(callApi(getLocation, { params: { locationId }, signal }));
    expect(error).toBe(signal.reason);
  });
});
