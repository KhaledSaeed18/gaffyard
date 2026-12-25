import { defineTheme } from '@astryxdesign/core/theme';
import { describe, expect, it, vi } from 'vitest';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
const { createTenantTheme, slugOfFileName } = await import('./tenant-theme');

const input = { slug: 'northlight', accent: '#1d4ed8', preset: 'gaffyard' } as const;
const original = createTenantTheme(input);

describe('createTenantTheme', () => {
  it('gives the same file for the same tenant', () => {
    expect(createTenantTheme(input)).toEqual(original);
    expect(original.fileName).toMatch(/^northlight-[0-9a-f]{12}\.css$/);
  });

  it.each([
    ['the accent', { accent: '#1d4ed9' }],
    ['the preset', { preset: 'stone' }],
  ] as const)('gives another file name when %s changes', (_name, change) => {
    expect(createTenantTheme({ ...input, ...change }).fileName).not.toBe(original.fileName);
  });

  it('gives another file name when the brand theme changes', async () => {
    vi.resetModules();
    vi.doMock('@/themes/gaffyard/gaffyard.js', () => ({
      gaffyardTheme: defineTheme({ name: 'gaffyard', tokens: { '--radius-container': '1px' } }),
    }));
    const changed = await import('./tenant-theme');
    expect(changed.createTenantTheme(input).fileName).not.toBe(original.fileName);
  });

  it('limits the CSS to the tenant and to the layers of Astryx', () => {
    expect(original.css).toMatch(/^@layer reset, astryx-base, astryx-theme;\n@layer reset \{/);
    expect(original.css).toContain('tenant-northlight');
    expect(original.css).not.toContain('tenant-sahra');
  });

  it('gives the browser a theme that is built and can be sent as JSON', () => {
    expect(original.theme).toMatchObject({ name: 'tenant-northlight', __built: true });
    expect(JSON.parse(JSON.stringify(original.theme))).toEqual(original.theme);
  });
});

describe('slugOfFileName', () => {
  it('reads the slug, which may have hyphens', () => {
    expect(slugOfFileName('north-light-0123456789ab.css')).toBe('north-light');
  });

  it.each(['northlight.css', 'northlight-0123.css', '-0123456789ab.css', '', 'x'])(
    'knows no slug in %j',
    (fileName) => {
      expect(slugOfFileName(fileName)).toBeUndefined();
    },
  );
});
