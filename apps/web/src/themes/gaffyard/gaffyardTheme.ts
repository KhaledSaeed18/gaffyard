import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

/**
 * The product's own look: Astryx's neutral theme with an amber accent and a stronger outline for
 * controls. After a change, run `pnpm themes:build`; `pnpm check` fails while the built files next to this
 * one are out of date.
 */
export const gaffyardTheme = defineTheme({
  name: 'gaffyard',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#b45309', '#f59e0b'],
    '--color-on-accent': ['#ffffff', '#1c1917'],
    // The outline of fields, checkboxes and radio buttons. That of `theme-neutral` has a contrast of 1.3:1
    // to 2.2:1, where WCAG 1.4.11 asks for 3:1. These are the stops 55 and 50 of its own grey scale, which
    // meta/astryx#15167 gives it too. Remove this when the installed `theme-neutral` has these values, or
    // darker ones in light and lighter ones in dark (doc 06).
    '--color-border-control': ['#848484', '#777777'],
  },
});
