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
    ['sahra.localhost:3300', '/en/orders/1?tab=items', '/sahra/en/orders/1?tab=items'],
    ['preview.vercel.app', '/en', '/northlight/en'],
  ])('rewrites %s%s to %s', (host, path, target) => {
    expect(getRewrittenUrl(respond(host, path))).toBe(`https://any.example${target}`);
  });

  it.each([
    ['/', '/en'],
    ['/orders?tab=1', '/en/orders?tab=1'],
    ['/fr', '/en/fr'],
    // Arabic is a locale of the product, but the app has none until M0 PR 3.
    ['/ar', '/en/ar'],
    ['/english', '/en/english'],
    // The route of a tenant cannot be reached by its slug.
    ['/sahra/en', '/en/sahra/en'],
  ])('redirects %s to %s, on the same host', (path, target) => {
    const response = respond('sahra.localhost', path);
    expect(response.status).toBe(307);
    expect(getRedirectUrl(response)).toBe(`https://any.example${target}`);
  });

  it.each(['/en/%zz', '/%', '/en/%c3%28'])('answers the malformed path %s with 400', (path) => {
    const response = respond('sahra.localhost', path);
    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    ['/', true],
    ['/en', true],
    ['/en/orders', true],
    ['/api', true],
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
  ])('handles %s: %s', (url, expected) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig, url })).toBe(expected);
  });
});
