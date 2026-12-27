import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { demoUsers } from '@gaffyard/mock-api/demo-users';
import { tenants } from '@gaffyard/mock-api/tenants';
import { type APIRequestContext, expect, test } from '@playwright/test';

/*
 * Next.js keeps the pages that it renders on request in files, 404s included. If the path of a request
 * reaches a prerendered route, anyone can fill the disk of the server and the shared cache in front of
 * it (DEC-34, DEC-36). The first request for a kind of path may store the one empty page for all paths
 * of that kind; the ones after it may store nothing.
 *
 * Runs before all other tests, because they add files too, and on a server of its own, for its log.
 */
const app = path.join(import.meta.dirname, '..');
const requestsPerFamily = 300;

let log = '';
let origin = '';
let server: ReturnType<typeof spawn>;

test.beforeAll(async ({ request }) => {
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
  // Port 0 is any free one. The address in the log is that of this server and of no other.
  server = spawn(process.execPath, [next, 'start', '--port', '0'], {
    cwd: app,
    env: { ...process.env, DEFAULT_TENANT: 'northlight' },
  });
  for (const stream of [server.stdout, server.stderr]) {
    stream?.on('data', (text) => {
      log += text;
    });
  }
  await expect(() => {
    origin = /http:\/\/localhost:\d+(?=\s)/.exec(log)?.[0] ?? '';
    expect(origin, log).not.toBe('');
  }).toPass();
  expect((await request.get(`${origin}/en`)).status()).toBe(200);
});
test.afterAll(() => {
  server.kill();
});

const files = () =>
  readdirSync(path.join(app, '.next'), { recursive: true, encoding: 'utf8' }).toSorted();

const kinds = {
  files: [
    '/api/tenant-theme/',
    '/api/tenant-theme/sahra.ar-',
    '/api/',
    '/_next/',
    '/_next/static/',
  ],
  'English pages': ['/en/', '/en/orders/', '/en/admin/'],
  'other pages': ['/ar/', '/ar/orders/', '/ar/account/', '/'],
} as const;
/** Northlight, the default tenant, has no Arabic: there each path under `/ar` is an unknown page. */
const hosts = [
  { host: 'localhost', malformed: '/en/%zz' },
  { host: 'sahra.localhost', malformed: '/ar/%zz' },
] as const;

async function expectUncached(
  request: APIRequestContext,
  url: string,
  host = 'localhost',
  status = 404,
) {
  const response = await request.get(`${origin}${url}`, { headers: { host } });
  const name = `${host}${url}`;
  expect(response.status(), name).toBe(status);
  expect(response.headers()['cache-control'] ?? '', name).not.toMatch(/s-maxage|public|immutable/);
}

async function expectAllUncached(
  request: APIRequestContext,
  requests: readonly (readonly [url: string, host: string, status: number])[],
) {
  // In groups, because the server refuses hundreds of connections at once.
  for (let start = 0; start < requests.length; start += 50) {
    const group = requests.slice(start, start + 50);
    await Promise.all(
      group.map(([url, host, status]) => expectUncached(request, url, host, status)),
    );
  }
}

/** What the server has stored and logged. Next.js writes files after it has sent the response. */
async function traces() {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return { files: files(), log };
}

const junk = Array.from({ length: requestsPerFamily }, (_, index) => `junk${index}`);
// A name that is no valid file name, and one that is too long for one.
const names = ['x%00', 'x'.repeat(600), ...junk];

// Many small tests, because all requests together take a busy computer longer than a test may.
const cases = hosts.flatMap((host) =>
  Object.entries(kinds).map(([kind, families]) => ({ ...host, kind, families })),
);
for (const { host, malformed, kind, families } of cases) {
  test(`requests for unknown ${kind} of ${host} store nothing`, async ({ request }) => {
    for (const family of families) {
      await expectUncached(request, `${family}first`, host);
    }
    const before = await traces();
    await expectAllUncached(
      request,
      families.flatMap((family) => names.map((name) => [`${family}${name}`, host, 404] as const)),
    );
    await expectUncached(request, malformed, host, 400);
    expect(await traces()).toEqual(before);
  });
}

/** It has no slash at its end, so the rule for the paths below it does not cover it. */
test('the address of the API itself is an unknown path like any below it', async ({ request }) => {
  const before = await traces();
  for (const { host } of hosts) {
    for (const url of ['/api', '/api?first', '/api/unknown']) {
      const response = await request.get(`${origin}${url}`, { headers: { host }, maxRedirects: 0 });
      expect(response.status(), url).toBe(404);
      expect(response.headers()['cache-control'], url).toBe('no-store');
      expect(await response.json(), url).toMatchObject({ code: 'route_not_found' });
    }
  }
  expect(await traces()).toEqual(before);
});

/** An old stylesheet name, which gets the current CSS. */
const staleName = (index: number) =>
  `/api/tenant-theme/sahra.ar-${index.toString(16).padStart(12, '0')}.css`;

test('requests for old stylesheet names store nothing', async ({ request }) => {
  await expectUncached(request, staleName(requestsPerFamily), 'localhost', 200);
  const before = await traces();
  await expectAllUncached(
    request,
    junk.map((_, index) => [staleName(index), 'localhost', 200] as const),
  );
  expect(await traces()).toEqual(before);
});

/** Were one of them to read the session, it would belong to one visitor and be rendered for each (DEC-59). */
test('a public page is prerendered, and the same with and without a session', async ({
  request,
}) => {
  // The server shows this tenant on `localhost`.
  const tenant = tenants.find(({ slug }) => slug === 'northlight');
  const [user] = tenant ? demoUsers(tenant) : [];
  expect(user).toBeDefined();
  const session = `gy-demo-user=${user?.id}.${Math.floor(Date.now() / 1000) + 3600}`;
  for (const url of ['/en', '/en/sign-in', '/en/signed-out']) {
    const get = (headers = {}) => request.get(`${origin}${url}`, { headers });
    const [plain, signedIn] = [await get(), await get({ cookie: session })];
    for (const response of [plain, signedIn]) {
      expect(response.status(), url).toBe(200);
      expect(response.headers(), url).toMatchObject({
        'cache-control': expect.stringContaining('s-maxage='),
        'x-nextjs-cache': 'HIT',
      });
    }
    expect(await signedIn.text(), url).toBe(await plain.text());
  }
});

/** Whether a record exists is known to the browser only, so the server answers each id (DEC-46). */
test('requests for made-up records store nothing', async ({ request }) => {
  const pages = [
    ['/en/admin/locations/', '', 'localhost'],
    ['/en/admin/locations/', '/edit', 'localhost'],
    ['/ar/admin/locations/', '', 'sahra.localhost'],
    ['/ar/admin/locations/', '/edit', 'sahra.localhost'],
  ] as const;
  for (const [start, end, host] of pages) {
    await expectUncached(request, `${start}first${end}`, host, 200);
  }
  const before = await traces();
  const ids = ['x%00', 'x'.repeat(600), ...junk.slice(0, 50).map((_, index) => `loc_${index}`)];
  await expectAllUncached(
    request,
    pages.flatMap(([start, end, host]) =>
      ids.map((id) => [`${start}${id}${end}`, host, 200] as const),
    ),
  );
  expect(await traces()).toEqual(before);
});
