import { defineTheme, generateThemeCSS } from '@astryxdesign/core/theme';
import { neutralIconRegistry } from '@astryxdesign/theme-neutral';
import { themePresetSchema } from '@gaffyard/contracts/tenant';
import { describe, expect, it, vi } from 'vitest';
import { themeModes, themes } from './astryx-themes';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
const { extendPreset } = await import('./shared/theme/preset-themes');

/** The app does not load the generated module, so these tests keep the two lists of themes the same. */
describe('the themes registered with the Astryx CLI', () => {
  it('are the presets of the contract, and `gothic`, which has no light version', () => {
    expect(Object.keys(themes).toSorted()).toEqual(
      [...themePresetSchema.options, 'gothic'].toSorted(),
    );
    expect(themeModes).toEqual({ gothic: 'dark' });
  });

  it.each(themePresetSchema.options)('%s is what the preset extends', (preset) => {
    const expected = defineTheme({ name: 'tenant', extends: themes[preset] });
    const actual = extendPreset[preset]({ name: 'tenant' });
    expect(generateThemeCSS(actual)).toEqual(generateThemeCSS(expected));
  });

  it.each(themePresetSchema.options)('%s has the icons that `Providers` gives to all', (preset) => {
    expect(themes[preset].icons).toEqual(neutralIconRegistry);
  });
});
