import {
  getRedirectUrl,
  getRewrittenUrl,
  unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import nextConfig from '../next.config';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
const { config, proxy } = await import('./proxy');

const respond = (host: string, path: string) =>
  proxy(new NextRequest(`https://any.example${path}`, { headers: { host } }));

describe('proxy', () => {
  it.each([
    ['northlight.gaffyard.example', '/en', '/northlight/en'],
    ['sahra.gaffyard.example', '/en', '/sahra/en'],
    ['sahra.gaffyard.example', '/ar', '/sahra/ar'],
    ['sahra.gaffyard.example', '/ar/orders/1?tab=items', '/sahra/ar/orders/1?tab=items'],
    ['sahra.localhost:3300', '/en/orders/1?tab=items', '/sahra/en/orders/1?tab=items'],
    ['preview.vercel.app', '/en', '/northlight/en'],
  ])('rewrites %s%s to %s', (host, path, target) => {
    expect(getRewrittenUrl(respond(host, path))).toBe(`https://any.example${target}`);
  });

  it.each([
    ['/', '/ar'],
    ['/orders?tab=1', '/ar/orders?tab=1'],
    ['/fr', '/ar/fr'],
    ['/AR', '/ar/AR'],
    ['/ar-SA', '/ar/ar-SA'],
    ['/english', '/ar/english'],
    // The route of a tenant cannot be reached by its slug.
    ['/sahra/en', '/ar/sahra/en'],
  ])('redirects %s to %s, on the same host and with the default locale', (path, target) => {
    const response = respond('sahra.localhost', path);
    expect(response.status).toBe(307);
    expect(getRedirectUrl(response)).toBe(`https://any.example${target}`);
  });

  it('treats a locale that the tenant does not offer as an unknown page in its default one', () => {
    const target = (path: string) => getRewrittenUrl(respond('northlight.localhost', path));
    expect(target('/ar')).toBe('https://any.example/northlight/en/ar');
    expect(target('/ar/orders?tab=1')).toBe('https://any.example/northlight/en/ar/orders?tab=1');
  });

  it('gives everyone the same answer, whatever the languages and cookies of the browser', () => {
    const headers = {
      host: 'sahra.localhost',
      'accept-language': 'en',
      cookie: 'NEXT_LOCALE=en',
      'x-forwarded-host': 'northlight.localhost',
      'x-forwarded-proto': 'ftp',
    };
    const answers = ['/', '/ar', '/en'].map((path) =>
      proxy(new NextRequest(`https://any.example${path}`, { headers })),
    );
    expect(
      answers.map((response) => [getRedirectUrl(response), getRewrittenUrl(response)]),
    ).toEqual([
      ['https://any.example/ar', null],
      [null, 'https://any.example/sahra/ar'],
      [null, 'https://any.example/sahra/en'],
    ]);
    for (const response of answers) {
      for (const name of ['set-cookie', 'vary', 'link']) {
        expect(response.headers.has(name), name).toBe(false);
      }
    }
  });

  it.each(['/en/%zz', '/ar/%zz', '/%', '/en/%c3%28'])(
    'answers the malformed path %s with 400',
    (path) => {
      const response = respond('sahra.localhost', path);
      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
    },
  );

  it.each([
    ['/', true],
    ['/en', true],
    ['/en/orders', true],
    ['/api', false],
    ['/apiary', true],
    ['/_nextbook', true],
    ['/favicon.icon', true],
    ['/en/favicon.ico', true],
    ['/en/report.pdf', true],
    ['/api/tenant-theme/northlight-0123456789ab.css', false],
    ['/_next/static/chunks/a.js', false],
    ['/_next/image?url=%2Fa.png&w=640&q=75', false],
    ['/_next/images', true],
    ['/_next/data/x.json', true],
    ['/_next/x', true],
    ['/favicon.ico', false],
    ['/mockServiceWorker.js', false],
    ['/mockServiceWorker.js.map', true],
    ['/mockServiceWorkerXjs', true],
    ['/en/mockServiceWorker.js', true],
  ])('handles %s: %s', (url, expected) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url })).toBe(expected);
  });
});
