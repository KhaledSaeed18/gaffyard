import { userIdSchema } from '@gaffyard/contracts/session';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storedDemoUser } from './demo-user-cookie';
import { mockAuth } from './mock-auth';

const now = Date.UTC(2026, 11, 27, 9);
const userId = userIdSchema.parse('usr_1a');
const page = { cookie: '' };
const onHost = (protocol: string) => vi.stubGlobal('window', { location: { protocol } });

beforeEach(() => {
  vi.useFakeTimers({ now });
  page.cookie = '';
  vi.stubGlobal('document', page);
  onHost('https:');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps the user for eight hours, for this host only and not for requests of other sites', async () => {
  await mockAuth.signIn({ userId });
  expect(page.cookie).toBe(
    `gy-demo-user=usr_1a.${now / 1000 + 28_800}; path=/; max-age=28800; samesite=lax; secure`,
  );
  expect(storedDemoUser()).toBe('usr_1a');
  vi.setSystemTime(now + 28_800_000);
  expect(storedDemoUser()).toBeUndefined();
});

it('leaves out `secure` where the site has no https, or the browser would drop the cookie', async () => {
  onHost('http:');
  await mockAuth.signIn({ userId });
  expect(page.cookie).toMatch(/; samesite=lax$/);
});

it('removes the user', async () => {
  await mockAuth.signIn({ userId });
  await mockAuth.signOut();
  expect(page.cookie).toBe('gy-demo-user=; path=/; max-age=0; samesite=lax; secure');
  expect(storedDemoUser()).toBeUndefined();
});

describe('where the browser keeps no cookies', () => {
  it('fails when it drops them without a word', async () => {
    vi.stubGlobal('document', Object.defineProperty({}, 'cookie', { get: () => '', set: vi.fn() }));
    await expect(mockAuth.signIn({ userId })).rejects.toThrow();
  });

  it('fails when it keeps the user before', async () => {
    const before = `gy-demo-user=usr_2b.${now / 1000 + 60}`;
    vi.stubGlobal(
      'document',
      Object.defineProperty({}, 'cookie', { get: () => before, set: vi.fn() }),
    );
    expect(storedDemoUser()).toBe('usr_2b');
    await expect(mockAuth.signIn({ userId })).rejects.toThrow();
  });

  it('fails when access throws, and signing out does not', async () => {
    const refuse = () => {
      throw new DOMException('The document is sandboxed', 'SecurityError');
    };
    vi.stubGlobal('document', Object.defineProperty({}, 'cookie', { get: refuse, set: refuse }));
    expect(storedDemoUser()).toBeUndefined();
    await expect(mockAuth.signIn({ userId })).rejects.toThrow();
    await expect(mockAuth.signOut()).resolves.toBeUndefined();
  });
});
