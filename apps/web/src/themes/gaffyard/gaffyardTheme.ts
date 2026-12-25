import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

/**
 * The product's own look: Astryx's neutral theme with an amber accent. After a change, run
 * `pnpm themes:build`; `pnpm check` fails while the built files next to this one are out of date.
 */
export const gaffyardTheme = defineTheme({
  name: 'gaffyard',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#b45309', '#f59e0b'],
    '--color-on-accent': ['#ffffff', '#1c1917'],
  },
});
