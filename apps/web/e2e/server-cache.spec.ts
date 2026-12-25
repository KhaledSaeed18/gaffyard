import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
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

const families = [
  '/api/tenant-theme/',
  '/api/tenant-theme/sahra.ar-',
  '/api/',
  '/_next/',
  '/_next/static/',
  '/en/',
  '/en/orders/',
  '/ar/',
  '/ar/orders/',
  '/',
] as const;
/** Northlight, the default tenant, has no Arabic: there each path under `/ar` is an unknown page. */
const hosts = ['localhost', 'sahra.localhost'];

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

/** An old stylesheet name, which gets the current CSS. */
const staleName = (index: number) =>
  `/api/tenant-theme/sahra.ar-${index.toString(16).padStart(12, '0')}.css`;

test('requests for unknown paths and old stylesheet names store nothing', async ({ request }) => {
  for (const host of hosts) {
    for (const family of families) {
      await expectUncached(request, `${family}first`, host);
    }
  }
  await expectUncached(request, staleName(requestsPerFamily), 'localhost', 200);
  const before = files();
  const logBefore = log;
  // A name that is no valid file name, and one that is too long for one.
  const names = ['x%00', 'x'.repeat(600)];
  for (let index = 0; index < requestsPerFamily; index += 1) {
    names.push(`junk${index}`);
  }
  const requests = [
    ...hosts.flatMap((host) =>
      families.flatMap((family) => names.map((name) => [`${family}${name}`, host, 404] as const)),
    ),
    ...Array.from(
      { length: requestsPerFamily },
      (_, index) => [staleName(index), 'localhost', 200] as const,
    ),
  ];
  // In groups, because the server refuses hundreds of connections at once.
  for (let start = 0; start < requests.length; start += 50) {
    const group = requests.slice(start, start + 50);
    await Promise.all(
      group.map(([url, host, status]) => expectUncached(request, url, host, status)),
    );
  }
  await expectUncached(request, '/en/%zz', 'localhost', 400);
  await expectUncached(request, '/ar/%zz', 'sahra.localhost', 400);
  // Next.js writes files after it has sent the response.
  await new Promise((resolve) => setTimeout(resolve, 1000));
  expect(files()).toEqual(before);
  expect(log).toBe(logBefore);
});
