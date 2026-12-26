import type { Budget } from './budgets.ts';

// About 2.5% above the measured size, so that the command palette on the first load is too much
// (DEC-52). The storefront has the shell of `shell-top-nav`, the other areas share one with a side bar, so
// they share one budget. The manifests have neither the stylesheet of the tenant (about 10 kB) nor the
// catalogue of Astryx for Arabic (12 kB), so the budgets of the pages for unknown paths are without them.
const css = 70_000;
const font = { en: 127_000, ar: 194_000 };
const storefront: Budget = {
  byLanguage: {
    en: { js: 341_000, css, font: font.en },
    ar: { js: 354_000, css, font: font.ar },
  },
};
const workspace: Budget = {
  byLanguage: {
    en: { js: 404_000, css, font: font.en },
    ar: { js: 417_000, css, font: font.ar },
  },
};
const unknownInStorefront: Budget = { js: 340_000, css: 58_500, from: 'manifests' };
const unknownInWorkspace: Budget = { js: 404_000, css: 58_500, from: 'manifests' };
/** By route. `check-budgets.ts` measures the build, and an end-to-end test what a browser loads. */
export const budgets: Readonly<Record<string, Budget>> = {
  '/[tenant]/[locale]': storefront,
  '/[tenant]/[locale]/[...path]': unknownInStorefront,
  '/[tenant]/[locale]/account': workspace,
  '/[tenant]/[locale]/account/[...path]': unknownInWorkspace,
  '/[tenant]/[locale]/ops': workspace,
  '/[tenant]/[locale]/ops/[...path]': unknownInWorkspace,
  '/[tenant]/[locale]/admin': workspace,
  '/[tenant]/[locale]/admin/[...path]': unknownInWorkspace,
  // The page of Next.js, with the scripts of `global-error.tsx`. The proxy lets nobody get to it.
  '/_not-found': { js: 204_000, css: 0, font: 0 },
  '/_global-error': 'error shell',
};
