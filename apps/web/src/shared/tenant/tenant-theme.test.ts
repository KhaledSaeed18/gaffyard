import { defineTheme } from '@astryxdesign/core/theme';
import { themePresetSchema } from '@gaffyard/contracts/tenant';
import { describe, expect, it, vi } from 'vitest';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
const { createTenantTheme, siteOfFileName } = await import('./tenant-theme');

const input = { slug: 'northlight', accent: '#1d4ed8', preset: 'gaffyard', locale: 'en' } as const;
const original = createTenantTheme(input);

describe('createTenantTheme', () => {
  it('gives the same file for the same tenant', () => {
    expect(createTenantTheme(input)).toEqual(original);
    expect(original.fileName).toMatch(/^northlight\.en-[0-9a-f]{12}\.css$/);
  });

  it.each([
    ['the accent', { accent: '#1d4ed9' }],
    ['the preset', { preset: 'stone' }],
    ['the locale', { locale: 'ar' }],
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
    expect(original.theme).toMatchObject({ name: 'tenant-northlight-en', __built: true });
    expect(JSON.parse(JSON.stringify(original.theme))).toEqual(original.theme);
  });
});

describe('the fonts of a theme', () => {
  const stacks = (theme: object) => {
    const { css } = createTenantTheme({ ...input, ...theme });
    return ['body', 'heading'].map(
      (part) => new RegExp(`--font-family-${part}: ([^;]+), sans-serif;`).exec(css)?.[1],
    );
  };

  it('have the Arabic one after that of the preset and before the system fonts', () => {
    const system = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial';
    expect(stacks({ preset: 'stone', locale: 'ar' })).toEqual([
      `Figtree, Fustat, ${system}`,
      `Montserrat, Fustat, "Figtree", ${system}`,
    ]);
  });

  it.each(themePresetSchema.options)('have it in the Arabic theme of %s only', (preset) => {
    const { css } = createTenantTheme({ ...input, preset, locale: 'ar' });
    // Code stays in its own font, and `var()` leads to one of the stacks above.
    const withoutFont = [...css.matchAll(/(--font-family-\w+|font-family):\s*([^;}]+)/g)].filter(
      ([, name = '', stack = '']) =>
        name !== '--font-family-code' && !stack.startsWith('var(') && !stack.includes(', Fustat, '),
    );
    expect(withoutFont.map(([declaration]) => declaration)).toEqual([]);
    // Nothing else differs from the English theme.
    const english = createTenantTheme({ ...input, preset }).css;
    expect(english).not.toContain('Fustat');
    expect(css.replaceAll(', Fustat', '').replaceAll('northlight-ar', 'northlight-en')).toBe(
      english,
    );
  });
});

describe('siteOfFileName', () => {
  it('reads the slug, which may have hyphens, and the locale', () => {
    expect(siteOfFileName('north-light.ar-0123456789ab.css')).toEqual({
      slug: 'north-light',
      locale: 'ar',
    });
    expect(siteOfFileName('light-ar.en-0123456789ab.css')).toEqual({
      slug: 'light-ar',
      locale: 'en',
    });
  });

  it.each([
    'northlight.css',
    'northlight-0123456789ab.css',
    'northlight.en-0123.css',
    'northlight.fr-0123456789ab.css',
    'northlight.toString-0123456789ab.css',
    '.en-0123456789ab.css',
    'a.b.en-0123456789ab.css',
    '',
    'x',
  ])('knows no tenant in %j', (fileName) => {
    expect(siteOfFileName(fileName)).toBeUndefined();
  });
});
