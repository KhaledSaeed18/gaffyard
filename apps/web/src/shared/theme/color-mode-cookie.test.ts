import { afterEach, describe, expect, it, vi } from 'vitest';
import { storeColorMode, storedColorMode } from './color-mode-cookie';

afterEach(() => vi.unstubAllGlobals());

it('stores a mode for a year, and reads it again', () => {
  const page = { cookie: '' };
  vi.stubGlobal('document', page);
  storeColorMode('dark');
  expect(page.cookie).toBe('gy-mode=dark; path=/; max-age=31536000; samesite=lax');
  expect(storedColorMode()).toBe('dark');
});

describe('where the browser refuses access to cookies', () => {
  const refuse = () => {
    throw new DOMException('The document is sandboxed', 'SecurityError');
  };

  it('knows no mode and does not throw, which would take down the page', () => {
    vi.stubGlobal('document', Object.defineProperty({}, 'cookie', { get: refuse, set: refuse }));
    expect(storedColorMode()).toBeUndefined();
    expect(() => storeColorMode('dark')).not.toThrow();
  });
});
