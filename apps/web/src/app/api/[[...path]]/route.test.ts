import { locationEndpoints } from '@gaffyard/contracts/location';
import { problemSchema } from '@gaffyard/contracts/problem';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
const { DELETE, GET, POST, PUT } = await import('./route');

afterEach(() => {
  vi.unstubAllEnvs();
});

const url = 'https://any.example/api/v1/locations';
const context = { params: Promise.resolve({ path: ['v1', 'locations'] }) };
const requestFrom = (host: string, path = '', method = 'GET', body?: BodyInit) =>
  new Request(`${url}${path}`, {
    method,
    headers: { host, 'Content-Type': 'application/json' },
    ...(body !== undefined && { body, duplex: 'half' }),
  });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('the route handler', () => {
  it.each([undefined, 'service-worker'])('has no API in a build with %s', async (host) => {
    vi.stubEnv('NEXT_PUBLIC_MOCK_API_HOST', host);
    const response = await GET(requestFrom('northlight.localhost'), context);
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(problemSchema.parse(await response.json()).code).toBe('route_not_found');
  });

  it('is the API of the tenant of the host in a build that selects it', async () => {
    vi.stubEnv('NEXT_PUBLIC_MOCK_API_HOST', 'route-handler');
    const list = async (host: string) => {
      const response = await GET(requestFrom(host, '?limit=100'), context);
      expect(response.headers.get('cache-control')).toBe('no-store');
      return locationEndpoints.listLocations.answer.parse(await response.json());
    };
    const northlight = await list('northlight.localhost');
    const [location] = northlight.items;
    expect(new Set(northlight.items.map(({ tenantId }) => tenantId))).toEqual(
      new Set(['ten_northlight']),
    );

    const path = `/${location?.id}?version=${location?.version}`;
    const deleted = await DELETE(requestFrom('northlight.localhost', path, 'DELETE'), context);
    expect(deleted.status).toBe(204);
    expect((await list('northlight.localhost')).total).toBe(northlight.items.length - 1);
    const sahra = await list('sahra.localhost');
    expect(new Set(sahra.items.map(({ tenantId }) => tenantId))).toEqual(new Set(['ten_sahra']));
    expect(sahra.total).toBe(26);
  });

  it('knows no location of another tenant', async () => {
    vi.stubEnv('NEXT_PUBLIC_MOCK_API_HOST', 'route-handler');
    const answer = await GET(requestFrom('northlight.localhost', '?limit=1'), context);
    const { items } = locationEndpoints.listLocations.answer.parse(await answer.json());
    const [{ id, version, ...location } = { id: '', version: 0 }] = items;
    const body = JSON.stringify({ ...location, version });
    const host = 'sahra.localhost';
    const answers = [
      await GET(requestFrom(host, `/${id}`), context),
      await PUT(requestFrom(host, `/${id}`, 'PUT', body), context),
      await DELETE(requestFrom(host, `/${id}?version=${version}`, 'DELETE'), context),
    ];
    for (const response of answers) {
      expect(await response.json()).toMatchObject({ status: 404, code: 'location_not_found' });
    }
  });

  it('reads a body, but not one without an end', async () => {
    vi.stubEnv('NEXT_PUBLIC_MOCK_API_HOST', 'route-handler');
    const post = async (body: BodyInit) =>
      (await POST(requestFrom('northlight.localhost', '', 'POST', body), context)).json();
    expect(await post('{}')).toMatchObject({ status: 422, code: 'validation_failed' });

    const text = requestFrom('northlight.localhost', '', 'POST', '{}');
    text.headers.set('Content-Type', 'text/plain');
    expect(await (await POST(text, context)).json()).toMatchObject({
      status: 415,
      code: 'unsupported_media_type',
    });

    let chunksRead = 0;
    const endless = new ReadableStream({
      pull: (controller) => {
        chunksRead += 1;
        controller.enqueue(new Uint8Array(10_000));
      },
    });
    expect(await post(endless)).toMatchObject({ status: 413, code: 'payload_too_large' });
    expect(chunksRead).toBeLessThan(20);
  });
});
