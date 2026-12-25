import { defineTheme, generateThemeCSS } from '@astryxdesign/core/theme';
import { neutralIconRegistry } from '@astryxdesign/theme-neutral';
import { themePresetSchema } from '@gaffyard/contracts/tenant';
import { describe, expect, it } from 'vitest';
import { themes } from './astryx-themes';
import { extendPreset } from './shared/theme/preset-themes';

/** The app does not load the generated module, so these tests keep the two lists of themes the same. */
describe('the themes registered with the Astryx CLI', () => {
  it('are the presets of the contract', () => {
    expect(Object.keys(themes).toSorted()).toEqual(themePresetSchema.options.toSorted());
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
