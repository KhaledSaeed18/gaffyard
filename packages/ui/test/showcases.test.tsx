import '@astryxdesign/theme-gothic/fonts.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-stone/fonts.css';
import { themePalette } from '@astryxdesign/core/palette';
import { VStack } from '@astryxdesign/core/Stack';
import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { stoneTheme } from '@astryxdesign/theme-stone/built';
import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import {
  type showcaseLooks,
  showcasePictures,
  showcaseWidths,
} from '../../../tooling/visual/settings';
import { type Look, renderInTheme } from './render';

/** Every template of the package. A new one also needs a line in `showcaseWidths`. */
const templates = import.meta.glob<ComponentType>('../templates/*.tsx', {
  eager: true,
  import: 'default',
});

const recipe = 'astryx-oklch-v2';
/** Both languages in fonts of the repository, so that a picture needs no font of the system. */
const tokens = {
  '--font-family-body': 'Figtree, Fustat, sans-serif',
  '--font-family-heading': 'Figtree, Fustat, sans-serif',
} as const;
/** Like the two demo tenants, whose own themes are made in the app: accent, preset and direction. */
const looks: Readonly<Record<(typeof showcaseLooks)[number], Omit<Look, 'mode'>>> = {
  northlight: {
    locale: 'en',
    dir: 'ltr',
    theme: defineTheme({
      name: 'picture-northlight',
      extends: neutralTheme,
      palette: themePalette({ accent: '#1d4ed8', recipe }),
      tokens,
    }),
  },
  sahra: {
    locale: 'ar',
    dir: 'rtl',
    theme: defineTheme({
      name: 'picture-sahra',
      extends: stoneTheme,
      palette: themePalette({ accent: '#0f766e', recipe }),
      tokens,
    }),
  },
};

describe('showcases', () => {
  const compared = new Set<string>();

  it('has a line in the settings for every template', () => {
    const files = Object.keys(showcaseWidths).map((name) => `../templates/${name}.tsx`);
    expect(Object.keys(templates).toSorted()).toEqual(files.toSorted());
  });

  it.each(showcasePictures)('looks like its picture: $name', async (picture) => {
    const { name, showcase, look, mode, width } = picture;
    const Showcase = templates[`../templates/${showcase}.tsx`];
    if (!Showcase) {
      throw new Error(`There is no template ${showcase}`);
    }
    await page.viewport(width, 1200);
    const { container } = await renderInTheme(
      <VStack padding={4}>
        <Showcase />
      </VStack>,
      { ...looks[look], mode },
    );
    await document.fonts.ready;
    await expect.element(page.elementLocator(container)).toMatchScreenshot(name);
    compared.add(name);
  });

  // A shorter list above, or a skipped test, leaves the other tests green.
  it('compared every picture', () => {
    expect([...compared]).toEqual(showcasePictures.map(({ name }) => name));
  });
});
