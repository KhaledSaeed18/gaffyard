import 'server-only';
import type { ThemePalette } from '@astryxdesign/core/palette';
import { type DefinedTheme, defineTheme } from '@astryxdesign/core/theme';
import { butterTheme } from '@astryxdesign/theme-butter/built';
import { chocolateTheme } from '@astryxdesign/theme-chocolate/built';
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
 * tenant: client code that imported this would load every theme. For the same reason nothing in the
 * app imports `astryx-themes.ts`, which adds the CSS of every theme to the page (DEC-36).
 *
 * Each `extends` names its import directly, although a table of themes and one call would be shorter:
 * doctor accepts a theme without its stylesheet only where it sees it in the `extends` of a
 * `defineTheme`. In a table, it asks for the `theme.css` of every preset.
 */
export const extendPreset: Readonly<Record<ThemePreset, (extension: Extension) => DefinedTheme>> = {
  gaffyard: (extension) => defineTheme({ ...extension, extends: gaffyardTheme }),
  neutral: (extension) => defineTheme({ ...extension, extends: neutralTheme }),
  stone: (extension) => defineTheme({ ...extension, extends: stoneTheme }),
  matcha: (extension) => defineTheme({ ...extension, extends: matchaTheme }),
  butter: (extension) => defineTheme({ ...extension, extends: butterTheme }),
  chocolate: (extension) => defineTheme({ ...extension, extends: chocolateTheme }),
  y2k: (extension) => defineTheme({ ...extension, extends: y2kTheme }),
};
