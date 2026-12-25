import type { ThemePalette } from '@astryxdesign/core/palette';
import { type DefinedTheme, defineTheme } from '@astryxdesign/core/theme';
import { butterTheme } from '@astryxdesign/theme-butter/built';
import { chocolateTheme } from '@astryxdesign/theme-chocolate/built';
import { gothicTheme } from '@astryxdesign/theme-gothic/built';
import { matchaTheme } from '@astryxdesign/theme-matcha/built';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { stoneTheme } from '@astryxdesign/theme-stone/built';
import { y2kTheme } from '@astryxdesign/theme-y2k/built';
import type { ThemePreset } from '@gaffyard/contracts/tenant';
import { gaffyardTheme } from '@/themes/gaffyard/gaffyard.js';

interface Extension {
  readonly name: string;
  readonly palette?: ThemePalette;
}

/**
 * Makes a theme from each preset. For the server only, which turns the result into the stylesheet of a
 * tenant: client code that imported this would load all eight. For the same reason nothing in the app
 * imports `astryx-themes.ts`, which adds the CSS of every theme to the page (DEC-36).
 */
export const extendPreset: Readonly<Record<ThemePreset, (extension: Extension) => DefinedTheme>> = {
  gaffyard: (extension) => defineTheme({ ...extension, extends: gaffyardTheme }),
  neutral: (extension) => defineTheme({ ...extension, extends: neutralTheme }),
  stone: (extension) => defineTheme({ ...extension, extends: stoneTheme }),
  matcha: (extension) => defineTheme({ ...extension, extends: matchaTheme }),
  butter: (extension) => defineTheme({ ...extension, extends: butterTheme }),
  chocolate: (extension) => defineTheme({ ...extension, extends: chocolateTheme }),
  gothic: (extension) => defineTheme({ ...extension, extends: gothicTheme }),
  y2k: (extension) => defineTheme({ ...extension, extends: y2kTheme }),
};
