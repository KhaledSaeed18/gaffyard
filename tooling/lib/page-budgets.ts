import type { Budget } from './budgets.ts';

// About 2.5% above the measured size, so that the command palette on the first load is too much
// (DEC-52). The storefront has the shell of `shell-top-nav`, the other areas share one with a side bar, so
// they share one budget. The manifests have neither the stylesheet of the tenant (about 10 kB) nor the
// catalogue of Astryx for Arabic (12 kB), so the budgets of the pages for unknown paths are without them.
const css = 70_000;
const font = { en: 127_000, ar: 194_000 };
const storefront: Budget = {
  byLanguage: {
    en: { js: 357_000, css, font: font.en },
    ar: { js: 372_000, css, font: font.ar },
  },
};
const workspace: Budget = {
  byLanguage: {
    en: { js: 426_000, css, font: font.en },
    ar: { js: 441_000, css, font: font.ar },
  },
};
// The pages around signing in have a frame without a navigation (DEC-58).
const signIn: Budget = {
  byLanguage: {
    en: { js: 319_000, css, font: font.en },
    ar: { js: 334_000, css, font: font.ar },
  },
};
const signedOut: Budget = {
  byLanguage: {
    en: { js: 309_000, css, font: font.en },
    ar: { js: 324_000, css, font: font.ar },
  },
};
const unknownInStorefront: Budget = { js: 355_000, css: 58_500, from: 'manifests' };
const unknownInWorkspace: Budget = { js: 426_000, css: 58_500, from: 'manifests' };

// The pages of the Locations slice (DEC-45). The two with an id are rendered on request.
const locationList: Budget = {
  byLanguage: {
    en: { js: 585_000, css, font: font.en },
    ar: { js: 600_000, css, font: font.ar },
  },
};
const newLocation: Budget = {
  byLanguage: {
    en: { js: 627_000, css, font: font.en },
    ar: { js: 642_000, css, font: font.ar },
  },
};
const locationDetail: Budget = { js: 521_000, css: 58_500, from: 'manifests' };
const editLocation: Budget = { js: 633_000, css: 58_500, from: 'manifests' };

/** By route. `check-budgets.ts` measures the build, and an end-to-end test what a browser loads. */
export const budgets: Readonly<Record<string, Budget>> = {
  '/[tenant]/[locale]': storefront,
  '/[tenant]/[locale]/[...path]': unknownInStorefront,
  '/[tenant]/[locale]/sign-in': signIn,
  '/[tenant]/[locale]/signed-out': signedOut,
  '/[tenant]/[locale]/account': workspace,
  '/[tenant]/[locale]/account/[...path]': unknownInWorkspace,
  '/[tenant]/[locale]/ops': workspace,
  '/[tenant]/[locale]/ops/[...path]': unknownInWorkspace,
  '/[tenant]/[locale]/admin': workspace,
  '/[tenant]/[locale]/admin/[...path]': unknownInWorkspace,
  '/[tenant]/[locale]/admin/locations': locationList,
  '/[tenant]/[locale]/admin/locations/new': newLocation,
  '/[tenant]/[locale]/admin/locations/[locationId]': locationDetail,
  '/[tenant]/[locale]/admin/locations/[locationId]/edit': editLocation,
  // The page of Next.js, with the scripts of `global-error.tsx`. The proxy lets nobody get to it.
  '/_not-found': { js: 218_000, css: 0, font: 0 },
  '/_global-error': 'error shell',
};
