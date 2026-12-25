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
import { pictureModes, showcaseLooks } from '../../../tooling/visual/settings';
import { type Look, renderInTheme } from './render';

/** Every template of the package, so a new one gets its pictures without a change here. */
const templates = import.meta.glob<ComponentType>('../templates/*.tsx', {
  eager: true,
  import: 'default',
});

const recipe = 'astryx-oklch-v2';
/** Like the two demo tenants, whose own themes are made in the app: accent, preset and direction. */
const looks: Readonly<Record<(typeof showcaseLooks)[number], Omit<Look, 'mode'>>> = {
  northlight: {
    locale: 'en',
    dir: 'ltr',
    theme: defineTheme({
      name: 'picture-northlight',
      extends: neutralTheme,
      palette: themePalette({ accent: '#1d4ed8', recipe }),
    }),
  },
  sahra: {
    locale: 'ar',
    dir: 'rtl',
    theme: defineTheme({
      name: 'picture-sahra',
      extends: stoneTheme,
      palette: themePalette({ accent: '#0f766e', recipe }),
      tokens: {
        '--font-family-body': 'Figtree, Fustat, sans-serif',
        '--font-family-heading': 'Figtree, Fustat, sans-serif',
      },
    }),
  },
};

describe.each(Object.entries(templates))('%s', (file, Showcase) => {
  const name = file.replace(/^.*\/|\.tsx$/g, '');
  const cases = showcaseLooks.flatMap((look) => pictureModes.map((mode) => ({ look, mode })));

  it.each(cases)('looks like its picture: $look, $mode', async ({ look, mode }) => {
    await page.viewport(800, 1200);
    const { container } = await renderInTheme(
      <VStack padding={4}>
        <Showcase />
      </VStack>,
      { ...looks[look], mode },
    );
    await document.fonts.ready;
    await expect
      .element(page.elementLocator(container))
      .toMatchScreenshot(`${name}-${look}-${mode}`);
  });
});
