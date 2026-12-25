# 07 — Decisions, evidence and open points

## How decisions are recorded

Owner decisions carry `Y` ids and engineering decisions carry `DEC-` ids. Each new decision is appended with its date, context, decision and consequences. Rules in doc 05 change only through a `DEC-` entry.

## 1. Decisions reserved for the product owner

The tech lead chose a default for each so planning could continue. If the owner changes any of them, the affected documents are updated. The owner accepted the defaults other than the name (Y1) on 2026-12-25.

| # | Question | Default chosen | What it affects |
|---|---|---|---|
| Y1 | Product name | Gaffyard, chosen by the tech lead on the owner's delegation; the owner can still change it. Replaces the working title "PrepBay" (see "Name clearance" below) | Branding, package names |
| Y2 | Business model | Multi-tenant software-as-a-service: many rental houses, each with its own brand | Tenancy in every record, theme studio, platform console |
| Y3 | Launch languages | English and Arabic | Locale catalogs, right-to-left testing on every screen |
| Y4 | Demo tenants | One US house (USD, English, Pacific time) and one Gulf house (AED, Arabic default, Gulf time) | Seed data, pricing and tax examples |
| Y5 | Backend language, later | TypeScript, so `contracts` and `domain` are reused as-is | M8; nothing before it |
| Y6 | Hosting and repository | Public GitHub repository, as instructed by the owner on 2026-12-25; Vercel previews to be set up in M0 | CI and deployment setup in M0 |
| Y7 | Tailwind | Not used | Rule U5; reversing it later is possible but dilutes the Astryx showcase |
| Y8 | Canary Astryx packages (`charts`, `lab`) | Not used in production code | Charts use Recharts; the timeline is custom |

## Name clearance (2026-12-25)

This was screening, not legal clearance. A trademark attorney should clear the name (US, UAE, Saudi) before commercial launch.

**"PrepBay" was rejected.**

- prepbay.app is a live ERP for event and AV rental companies in the Gulf, the same industry.
- eBay owns prepbay.com and filed extensions of time to oppose a 2017 US application for PREPBAY, which the applicant then abandoned.
- A software firm in India also trades as Prepbay.
- Any "-bay" name is avoided.

**"Gaffyard" was screened twice, by independent passes.**

- No company, product or app was found.
- No exact or close wordmark was found at the USPTO, in EUIPO or UKIPO data via TMview, or in the WIPO Global Brand Database.
- gaffyard .com, .io, .app, .dev, .co, .net and .ai were unregistered on the check date.
- The GitHub user, npm package and scope, PyPI and Docker Hub names were free.

**Cautions.**

- "Gaff" (gaff.tools) is an existing film-production scheduling product.
- "GAFFALO" is a pending US application (filed 2026-10-30, classes 9 and 42) for a crew time and invoicing app that also bills gear rentals.
- "Gaff yard" is a nautical term.
- Several unrelated GAFF* and GAFFER marks exist.

**Not checked:** the Saudi register, UAE and Indian national registers, Arabic-script marks, and unregistered (common-law) use.

Preferred Arabic transliteration: غافيارد.

## 2. Decisions made, with reasons

| # | Decision | Reason |
|---|---|---|
| DEC-01 | Next.js 16 App Router on Turbopack | Astryx's first-class path: its docs site and all Next examples; server/client boundaries of components are tested upstream |
| DEC-02 | Astryx prebuilt CSS; StyleX only for the project's own layout styles | Simplest supported path; 17 of 58 templates need the StyleX compiler anyway |
| DEC-03 | StyleX compiled through `@stylexjs/postcss-plugin` with `withStylex`, no Babel config file, pending the spike | StyleX's documented Next.js setup; keeps SWC on. Astryx's example uses a Babel config file instead, so both are tested |
| DEC-04 | TypeScript 6.0.x | Next.js 16.5 supports TypeScript 7 only behind an experimental flag; typescript-eslint does not support 7 yet |
| DEC-05 | Biome for lint and format; dependency-cruiser and knip for architecture | `next lint` is gone; Biome has Next and React rule domains but cannot express layered boundaries |
| DEC-06 | Client-side data fetching against an in-browser mock API during the client-first phase | The mock database lives in the browser; queries are written so server prefetch is a later per-route switch |
| DEC-07 | Contract-first REST with Zod schemas as the source of truth | Keeps the backend choice open; schemas double as form validation |
| DEC-08 | Business rules in a framework-free `domain` package | The same code runs in the mock now and the server later; fully unit-testable |
| DEC-09 | The mock API enforces production rules (validation, permissions, transitions) | Otherwise the UI is built against behaviour that will not exist |
| DEC-10 | TanStack Query, TanStack Form, nuqs, Zustand (three stores) | One tool per kind of state; all current and compatible with React 19 |
| DEC-11 | Product components in `packages/ui`, registered as an Astryx integration | The project's components become discoverable through the same CLI agents already use |
| DEC-12 | Feature folders with one public entry; features never import each other | Lets milestones run in parallel and keeps change local |
| DEC-13 | Component tests in Vitest Browser Mode; journeys in Playwright | Vitest's recommended approach for components; async Server Components can only be tested end to end |
| DEC-14 | Order commercial status separate from warehouse allocation status | Matches how Rentman and Current RMS model partial pickups and returns |
| DEC-15 | Quotes do not reserve stock unless an explicit, expiring hold is placed | The default behaviour across the tools researched |
| DEC-16 | Overbooking prevented by default, with a per-model shortage limit | Safer default (Booqable's model); Current RMS allows overbooking by default and users must opt out |
| DEC-17 | Node.js 24 LTS (≥ 24.15) | Required by Vitest 5; satisfies Astryx CLI and MSW 3 |

## 3. What was verified, and how

### Astryx (read directly from `meta/astryx` at commit `247afec`, 2026-12-25)

- Version 0.7.35, beta; peers React ≥ 19 and `@stylexjs/stylex` ^0.19; CLI needs Node ≥ 22.13; themes pin the exact core version.
- 58 page templates under `packages/cli/assets/templates/pages`; 17 import `@stylexjs/stylex`, 9 import `recharts`.
- `apps/example-nextjs-stylex` compiles app StyleX with a Babel config and the StyleX PostCSS plugin on default `next dev` / `next build`.
- `apps/example-nextjs-source` (compiling Astryx itself) is documented as webpack-only; the project does not use it.
- Runtime tenant theming: `themePalette` from `@astryxdesign/core/palette` with a pinned recipe; `<Theme mode>`; nested themes; `data-theme` on `<html>` for first paint.
- Right-to-left is automatic from the locale once `<html dir>` matches.
- Core `Table` ships plugin hooks for sorting, filtering, selection, pagination, infinite scroll, grouping, tree data, row expansion, sticky columns, column resize and settings, and virtualisation.
- `charts`, `vega`, `lab` and `react-native` are published under the `canary` tag only.
- Integrations (`astryx.integration.*`) let a package contribute components, templates, themes, docs and agent guidance.
- The Astryx CLI itself has not been run; everything above is from source and docs.

### Next.js and libraries (official docs, read 2026-12-25 by a research agent; links below)

- Turbopack is the default for dev and build; a custom `webpack` config fails a default build; Babel config is applied automatically under Turbopack while SWC still does Next's internal transforms.
- `proxy.ts` replaces `middleware.ts`, runs on Node, and must not be the only auth check.
- `cacheComponents: true` is stable; pair it with `partialPrefetching: true`.
- `typedRoutes` and `reactCompiler` are stable top-level flags.
- `next lint` is removed.
- TypeScript 7 is supported only through `experimental.useTypeScriptCli`.
- MSW 3 is ESM-only with split entry points and has no official Next.js recipe.
- TanStack Query's docs now use `queryClient.query` for server prefetch; `queryOptions` factories are the recommended sharing pattern.
- TanStack Form takes Zod schemas directly and offers `createFormHook` to bind design-system fields.
- next-intl documents `proxy.ts` and a root-params pattern for Cache Components; it has no direction helper.
- Vitest Browser Mode is stable and recommended for component tests; Vitest 5 needs Node ≥ 24.15.

Not confirmed by any doc, so tested in the spike: `next/font` beside a Babel config under Turbopack; MSW 3 under Turbopack; React Compiler with the StyleX loader; next-intl translations inside `'use cache'`.

One inconsistency to be aware of: the research agent read Astryx's README at a `facebook/astryx` URL and reported two READMEs disagreeing about the source-build setup. The `meta/astryx` repository was read directly; since the project does not use the source build, this does not affect the plan.

### Rental domain (research agent; vendor help centres and rental houses' published terms)

Read directly: Booqable, Flex, Lensrentals, Rule, AbelCine, Procam, ShareGrid, Vistek, HSE. Current RMS and Rentman help pages blocked direct access, so claims from them rest on search excerpts. Items the research could not confirm are listed in doc 02 section 9.

## 4. Risks

| Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|
| Astryx is beta and releases often; APIs may change | High | Rework on upgrade | Exact pins, upgrade only at milestone starts, `astryx upgrade` codemods, visual baselines to catch regressions |
| StyleX compile path under Turbopack misbehaves | Medium | Slower builds or a forced Babel config | Two candidate setups in the spike; worst case is the setup Astryx's own example already uses |
| MSW 3 service worker is unreliable with Turbopack or hot reload | Medium | Slow development loop | Handlers are plain `Request → Response` functions; fallback host is a Route Handler |
| Availability timeline is a large custom component | High | Schedule | Design spike in M1; built on Astryx virtualisation hooks; isolated in `packages/ui` |
| The mock drifts from what a real server will do | Medium | Rework in M8 | Rule D6, contract tests, logic shared through `domain` |
| Domain details are wrong for real houses | Medium | Product fit | Policies are configuration, not code; validate with a practitioner before M8 |
| Strict rules slow early delivery | Certain | Slower M0–M2 | Accepted: the reference slice makes later milestones faster and consistent |
| Cache Components constraints surprise feature work | Medium | Blocking-route errors | Patterns fixed in the M0 reference slice; data fetching is client-side in this phase |

## 5. Sources

Astryx: https://github.com/meta/astryx · https://astryx.atmeta.com

Next.js: https://nextjs.org/docs/app/guides/upgrading/version-16 · https://nextjs.org/docs/app/api-reference/turbopack · https://nextjs.org/docs/app/api-reference/file-conventions/proxy · https://nextjs.org/docs/app/getting-started/caching · https://nextjs.org/docs/app/api-reference/config/next-config-js/useTypeScriptCli

StyleX: https://stylexjs.com/docs/learn/installation/nextjs

TypeScript 7: https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/

MSW 3: https://mswjs.io/docs/migrations/2.x-to-3.x

TanStack: https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr · https://tanstack.com/form/latest/docs/framework/react/guides/form-composition

nuqs: https://nuqs.dev/docs/adapters · next-intl: https://next-intl.dev/docs/routing/setup · Biome: https://biomejs.dev/linter/domains/ · Vitest: https://vitest.dev/guide/browser/

Rental software: https://help.booqable.com/en/articles/3845244-the-booqable-order-workflow · https://help.booqable.com/en/articles/3461344-glossary · https://help.current-rms.com/articles/660518-how-is-availability-calculated · https://support.rentman.io/hc/en-us/articles/23361953107346-Difference-between-Project-Status-and-Equipment-Status-in-the-Warehouse · https://www.flexrentalsolutions.com/event-rental-software-features/warehouse-logistics/manifest-management/ · https://www.hirehop.com/api_documentation/

Rental houses' terms: https://www.abelcine.com/help-center/rental-policies-and-procedures · https://www.rule.com/?p=2339 · https://www.lensrentals.com/rental-agreement · https://procam.com/pages/rentals-faq · https://www.vistek.ca/rentals/policies

Payments and safety: https://docs.stripe.com/payments/place-a-hold-on-a-payment-method · https://www.pcisecuritystandards.org/faqs/1438/ · https://www.hse.gov.uk/electricity/faq-portable-appliance-testing.htm
