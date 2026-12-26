# 07 — Decisions, evidence and open points

## 1. How decisions are recorded

- Owner decisions carry `Y` ids and are listed in section 2.
- Engineering decisions carry `DEC-` ids. Each one is appended to section 5 as its own subsection with the same five parts: date, context, decision, consequences, evidence. An undecided question is recorded the same way and marked **OPEN**.
- DEC-01 to DEC-17 predate this format. They stay in section 4 as a legacy summary table; nothing is added to it.
- A decision is not rewritten, apart from factual corrections. A later one supersedes it, and both say so.
- Rules in doc 05 change only through a `DEC-` entry.

Evidence is cited as branch, file and section. The spike branches are throwaway and are not merged; the cited reports are at commit `77bcf0b` (`spike/m0-core`) and commit `84e2055` (`spike/m0-infra`).

## 2. Decisions reserved for the product owner

The tech lead chose a default for each so planning could continue. If the owner changes any of them, the affected documents are updated. The owner accepted the defaults on 2026-12-25 with two exceptions: the name (Y1) and the repository, which the owner made public instead of the private default (Y6).

| # | Question | Default chosen | What it affects |
|---|---|---|---|
| Y1 | Product name | Gaffyard, chosen by the tech lead on the owner's delegation; the owner can still change it. Replaces the working title "PrepBay" (see section 3, "Name clearance") | Branding, package names |
| Y2 | Business model | Multi-tenant software-as-a-service: many rental houses, each with its own brand | Tenancy in every record, theme studio, platform console |
| Y3 | Launch languages | English and Arabic | Locale catalogs, right-to-left testing on every screen |
| Y4 | Demo tenants | One US house (USD, English, Pacific time) and one Gulf house (AED, Arabic default, Gulf time) | Seed data, pricing and tax examples |
| Y5 | Backend language, later | TypeScript, so `contracts` and `domain` are reused as-is | M8; nothing before it |
| Y6 | Hosting and repository | Public GitHub repository, chosen by the owner on 2026-12-25 over the private default; Vercel previews to be set up in M0 | CI and deployment setup in M0 |
| Y7 | Tailwind | Not used | Rule U5; reversing it later is possible but dilutes the Astryx showcase |
| Y8 | Canary Astryx packages (`charts`, `vega`, `lab`, `react-native`) | Not used in production code | Charts use Recharts; the timeline is custom |

## 3. Name clearance (2026-12-25)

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

## 4. Legacy summary of decisions DEC-01 to DEC-17

All dated 2026-12-25 and made before the M0 spikes. Newer decisions are in section 5. One correction: DEC-04 also cited typescript-eslint, which the project does not use because it lints with Biome; that clause was removed.

| # | Decision | Reason |
|---|---|---|
| DEC-01 | Next.js 16 App Router on Turbopack | Astryx's first-class path: its docs site and all Next examples; server/client boundaries of components are tested upstream |
| DEC-02 | Astryx prebuilt CSS; StyleX only for the project's own layout styles | Simplest supported path; 17 of 58 templates need the StyleX compiler anyway |
| DEC-03 | **StyleX part superseded by DEC-19.** StyleX compiled through `@stylexjs/postcss-plugin` with `withStylex`, no Babel config file, pending the spike | StyleX's documented Next.js setup; keeps SWC on. Astryx's example uses a Babel config file instead, so both are tested |
| DEC-04 | TypeScript 6.0.x | Next.js 16.5 supports TypeScript 7 only behind an experimental flag |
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

## 5. Decisions from DEC-18 onward

### DEC-18 — Exception to rule U5 for the app stylesheet

**Date.** 2026-12-25

**Superseded in part by DEC-36:** the app does not import `astryx-themes.ts`; `globals.css` imports the font files.

**Context.** Rule U5 bans imported `.css` files, but Astryx is consumed as prebuilt CSS and StyleX needs a directive in a stylesheet. The exception was merged into doc 05 before a decision was written. It is recorded here retroactively, because rules change only through a decision.

**Decision.**

- One `globals.css` in the app imports Astryx's core stylesheets (`reset.css`, `astryx.css`) and holds the `@stylex;` directive.
- CSS generated by `astryx theme build` is allowed, and so are the stylesheets that the generated `astryx-themes.ts` imports: each added theme's CSS and, for stock themes, its `fonts.css`.
- No other stylesheet file is allowed.

**Consequences.**

- The merged wording also let `globals.css` import theme CSS. The spike showed that the generated `astryx-themes.ts` imports theme CSS and fonts itself, so `globals.css` must not; U5 now says so.
- The doctor gate allows exactly one stylesheet import (DEC-22).

**Evidence.**

- `spike/m0-core`: `spikes/core/REPORT.md`, sections E5 ("What needs a build") and "Recommended configuration".

### DEC-19 — StyleX compilation through the project's own Turbopack loader

**Date.** 2026-12-25

**Context.** DEC-03 planned the setup in the StyleX documentation, `withStylex` from `@stylexjs/postcss-plugin/next`. That entry point is in no published release; the latest is 0.19.2. Two alternatives work: a small loader owned by the project, once two faults found by the verification were corrected, and the `babel.config.js` setup of Astryx's example.

**Decision.**

- Use the project's own Turbopack loader, in the verified `a-loader-fixed` form, plus `@stylexjs/postcss-plugin`. The loader runs Babel only on files that import StyleX, options are passed as loader options so that Turbopack's cache keys on them, and there is no Babel config file.
- `classNamePrefix` is `gy`. Astryx's prebuilt classes use StyleX's default prefix, and a collision silently restyled a component.
- `debug` is `false`, so development and production resolve styles identically.
- Alias paths are built from `process.cwd()`; `__dirname` breaks them under Turbopack.
- The PostCSS `include` lists `packages/ui/src`. Without it that package's CSS is missing and no error is shown.
- Packaged components live under `packages/ui/src`, the path the `include` covers, because CSS for files outside it goes missing silently.
- `turbopack.root` is set to the workspace root.
- `transpilePackages` is not needed.
- Fallback: the `babel.config.js` setup of Astryx's `apps/example-nextjs-stylex`.

**Consequences.**

- Supersedes the StyleX part of DEC-03.
- The project owns a loader of about 20 lines until `withStylex` is released. Migration: delete the loader, move the options into the PostCSS entry, set `styleResolution` explicitly (its default changes on StyleX `main`), keep `debug: false`, and repeat the spike's override, `null`-value and workspace-package checks.
- A production-build test asserts that one `packages/ui` component has its style. It guards against missing CSS; it cannot detect a wrong `debug` value, so the loader options file is guarded by review (rule U15).
- Speed is not the reason: with React Compiler on, the loader compiled 600 extra components about 15 % faster than the fallback, about 1 s of a 12 s build. The reason is that a Babel config file puts every app file through Babel and would have to be undone later.
- The spikes ran with the prefix `g`. `gy` has since run in M0 PR 1, in development and in a production build, and a production test checks it together with the order of the layers.

**Evidence.**

- `spike/m0-core`: `spikes/core/VERIFICATION.md`, "Corrections to the report" items 1 to 3, sections V2, F3 and R1.
- `spike/m0-core`: `spikes/core/REPORT.md`, section E2.
- `spike/m0-core`: `spikes/core/variants/a-loader-fixed/`.

### DEC-20 — Theme mode set by a pre-paint script

**Date.** 2026-12-25

**Context.** Pages are prerendered and the visitor's mode is in a cookie. Reading `cookies()` in the root layout fails the build under Cache Components unless every page becomes dynamic. The core report recommended a proxy rewrite; the verification compared it with a pre-paint script and recommended the script.

**Decision.**

- A small blocking script in `<head>` puts the mode of the cookie on `<html>`, as the attribute `data-gy-mode`, before the first paint. For "system" there is no attribute, and CSS follows the operating system.
- **`<html>` holds the mode, and nothing above the pages knows it** (changed on 2026-12-26). The root layout has a `color-scheme` for each value of the attribute. Astryx's `Theme` stays on "system" for good, where it follows the `color-scheme` of `<html>`. The switch reads the attribute with `useSyncExternalStore` and is the only component that renders again after a choice.
- One layout effect puts the attributes back after `Theme` has started, which removes its own, and after a change of the language, which gives `<html>` those of the tenant's default mode. In `useEffect` it flashed.
- Rejected: giving `Theme` the mode, as this record did until 2026-12-26. The static HTML starts with "system", so the mode changed as soon as React had started. That is a change of a context above parts of the page whose scripts were still on their way, and React then throws the HTML of the server away and renders the page again. On a slow network the pages of Sahra had the wrong colours for about 1.4 seconds, the focus of the keyboard was lost, and the page was painted a second time after 6.7 seconds (DEC-56).
- The proxy rewrite is rejected. It returns different HTML for one URL without `Vary: Cookie`, which is unsafe behind a shared cache, and it prerendered 51 pages instead of 23.

**Consequences.**

- All pages stay static, with one HTML version per URL.
- `suppressHydrationWarning` is required on `<html>`; it covers only that element's attributes.
- The script uses the `InlineScript` helper from the Next.js guide, because a plain `<script>` logs a development error on a locale switch.
- A test releases the scripts of a page one after another, as a slow network does. It compares the colours of every frame, and checks that the heading is the same element before and after React starts, and that a link keeps the focus. 11 of its 23 cases fail with the provider of before.
- The spike's flash check is kept as a regression test. In the spike it found no colour change in 6 of 6 runs with this setup, and 4 of 6 runs flashed with `useEffect`.
- The script is the same on every page, so it needs one hash in a Content-Security-Policy (see DEC-30).

**Evidence.**

- `spike/m0-core`: `spikes/core/VERIFICATION.md`, sections F1 and R2.
- `spike/m0-core`: `spikes/core/REPORT.md`, section E5 ("Dark mode on the server").

### DEC-21 — Tenant resolved from the host, accent served as a hashed stylesheet

**Date.** 2026-12-25

**Superseded in part by DEC-34** (`<tenant>.localhost` in every build) **and DEC-36** (what the hash covers, when the stylesheet is generated, what an old name of it gets, what `useTheme` sees).

**Context.** Astryx injects runtime theme CSS only after hydration, so a tenant accent flashes unless the server sends its CSS. That CSS is about 220 kB raw (12 kB gzip), too large to inline.

**Decision.**

- `proxy.ts` resolves the tenant from the host through a host map and passes it to the app as a root param.
- Local development uses `<tenant>.localhost` subdomains. A host that is not in the map, such as plain `localhost` or a Vercel preview URL, resolves to the tenant named by the validated environment value `DEFAULT_TENANT`.
- In the client-first phase (M0 to M7) the stylesheet route reads tenant settings from the seed data, whose module can be imported on the server.
- The tenant accent CSS, from `themePalette`, is generated on first request and served from a stylesheet URL that contains a hash of the accent, the Astryx version and the brand theme version. Long-lived caching is therefore safe.
- `defineVars` keys that start with `--` are banned (rule U16). The distinct class prefix protects class names only; such a key is used as written and could override an Astryx token.

**Consequences.**

- The host is part of a shared cache's key, so unlike a cookie it cannot serve one visitor's variant to another. For the same reason the development tenant switcher changes host instead of setting a cookie.
- Once tenant settings are on the server (M8), a new tenant or a changed accent needs no deployment. Known tenants can still be prerendered.
- The accent comes from the tenant record, and the stylesheet route serves only the current hash of an accent.
- The browser is given the theme marked as built, so it does not inject a second copy.
- JavaScript that reads token values (`useTheme`) sees the brand theme's values, not the tenant's.
- Seeded tenants do not flash in the client-first phase. An accent edited in the theme studio is saved in the browser's mock store, which the server cannot read, and is applied after hydration with runtime `themePalette`. A brief flash for a tenant whose accent was edited locally is an accepted limitation of the mock phase.
- The limitation ends in M8: tenant settings move to the server and the stylesheet URL's hash changes on save. A flash-free edited accent is an M8 exit criterion (doc 06).
- In the spike the tenant record was a constant on the server, and an unknown host resolved to a hard-coded tenant. The host map, `DEFAULT_TENANT` and the seed-data source are requirements for the real implementation, not verified behaviour.

**Evidence.**

- `spike/m0-core`: `spikes/core/VERIFICATION.md`, "Corrections to the report" item 6, sections V2 (variables) and F2.
- `spike/m0-core`: `spikes/core/REPORT.md`, section E5 ("Tenant accent").
- `spike/m0-core`: `spikes/core/variants/tenant-host/`.

### DEC-22 — A gate script around Astryx doctor

**Date.** 2026-12-25

**Context.** The plan required zero doctor warnings. An app that uses StyleX cannot reach that: doctor always reports `built-astryx-purity` for `stylex.create` and for the `globals.css` import. It also exits 0 on warnings and cannot be configured.

**Decision.**

- The zero-warnings requirement is replaced by a gate script that runs in CI after the build and reads doctor's JSON output.
- It fails on any `fail`.
- It fails on any `warn` other than `built-astryx-purity`.
- It fails on any purity category other than Styling, such as raw elements or raw icons.
- It fails on any Styling finding that is not a `stylex.create` call or the single `globals.css` import.
- Rule U4 is enforced by lint, because doctor does not detect hex or px literals.
- Only `import * as stylex` is allowed (rule U14), because a renamed or named import hides `stylex.create` from the checks.

**Consequences.**

- Inline styles in an official template are replaced when it is added; `dashboard` has three.
- The gate compares counts, because doctor's message lists only five findings. It also fails if files were not read or if the message format changes, so an Astryx upgrade may require updating it.
- The lint rules for the import form (rule U14) and for `defineVars` keys (rule U16) were written in M0 PR 1; committed fixtures prove them.
- The lint rule for literals has to be written by the project: Biome's `noHexColors` did not report a hex value inside a `style` object in TSX, and hex and px values inside `stylex.create` passed the spike's lint.

**Evidence.**

- `spike/m0-core`: `spikes/core/VERIFICATION.md`, "Corrections to the report" item 4, sections V6 and R3.
- `spike/m0-core`: `spikes/core/REPORT.md`, section E7.
- `spike/m0-infra`: `spikes/infra/REPORT.md`, section B4 ("Not enforceable, or only in part").
- Finding (f), independent verification, 2026-12-25 (section 6).

### DEC-23 — Mock API hosts

**Date.** 2026-12-25

**Context.** The plan left the host open between an MSW service worker and a Next.js Route Handler. Both passed the same browser flow locally, in development and in a production build.

**Decision.**

- The MSW service worker is the default host: each visitor has private data that survives reloads.
- A Next.js Route Handler is the alternative host. It is included only in builds whose validated host variable selects it.
- There is no runtime fallback between hosts.
- The API client waits for the worker. The UI is never gated while the worker starts, because that broke instant navigation.
- The worker's start promise is remembered, because React Strict Mode starts it twice.
- In a service-worker build, a failed or blocked worker start shows a blocking, recoverable error state. It says what happened, offers a retry action that clears the remembered start promise, and notes that a build using the route host exists for environments without service workers.
- Persistence is safe with two tabs open: writes are per record, not whole snapshots, and a two-tab test proves it.
- Handlers stay plain `Request → Response` functions shared by all hosts and by the contract tests.

**Consequences.**

- The Route Handler's data is shared by all visitors and lost on a restart, so it is not suitable as the main demo host.
- `msw/browser` does not resolve in the server graph, so its dynamic import sits directly behind a `typeof window` check.
- An environment without service workers needs a separate build that selects the route host.
- The spike code did not meet the requirements on build exclusion, start failure and two open tabs (findings (b), (c) and (d)). They are requirements for the real implementation, not verified behaviour.

**Evidence.**

- `spike/m0-infra`: `spikes/infra/REPORT.md`, section B2.
- Findings (b), (c) and (d), independent verification, 2026-12-25 (section 6).

### DEC-24 — Lint and architecture enforcement

**Date.** 2026-12-25

**Context.** All 17 deliberate boundary violations in the infrastructure spike failed. Several tools, however, report a problem and still exit 0, and the independent verification found ways around some rules.

**Decision.**

- Biome runs with warnings as errors.
- Small GritQL plugins cover rules that Biome lacks. Each has a committed failing fixture that CI checks.
- A suppression check fails on `biome-ignore` and on TypeScript suppressions without a reason (rule T9).
- The API client restriction (rule D2) is enforced on resolved paths by dependency-cruiser. An import pattern in lint could be bypassed by a relative import from `shared/lib`.
- Lint rules cover `packages/ui`.
- knip uses `includeEntryExports` for packages that export `./*`; without it, dead code in them is not reported.
- Coverage thresholds are defined once and applied from both root and package runs. A root Vitest run ignores a package's own threshold.

**Consequences.**

- dependency-cruiser exits with the number of errors, so CI tests for non-zero.
- A Biome `overrides` entry replaces a rule's options, so a restriction has to be repeated in each override.
- Destructuring `fetch` from `globalThis` is rejected since M0 PR 1. Reading it from a variable that holds `globalThis` still passes lint and is left to review (doc 05 section 11).

**Evidence.**

- `spike/m0-infra`: `spikes/infra/REPORT.md`, sections B4 and B5.
- Findings (a), (e) and (g), independent verification, 2026-12-25 (section 6).

### DEC-25 — Forms bind Astryx inputs without an extra Field

**Date.** 2026-12-25

**Context.** Rule F2 required every input to sit inside an Astryx `Field`. `TextInput` and most other Astryx inputs already contain one, and Astryx documents `Field` as a wrapper for custom controls.

**Decision.**

- `Field` is used only around controls that show no label and have no `status` of their own. `SegmentedControl` is one: its required `label` is used only as `aria-label`. The others are bound through the project's form hook without an extra `Field`. Rule F2 is reworded.
- `astryx component <Name>` is checked before wrapping. In 0.7.35, `SegmentedControl` and `Calendar` do not contain a `Field`.
- One Zod schema serves the form and the contract.
- Server field errors from problem details are mapped onto the fields.

**Consequences.**

- The binding turns both schema errors and server errors into one message. Both are objects: a server error is `{code, message}` (doc 03 section 4).
- Astryx repeats a field error in a live region, so tests assert the field's accessible description, not the error text.

**Evidence.**

- `spike/m0-infra`: `spikes/infra/REPORT.md`, section B3, for `TextInput`.
- Independent review of PR #2, 2026-12-25: source check of the installed `@astryxdesign/core` 0.7.35, for the other inputs; no spike report covers them.

### DEC-26 — Internal links through a route helper

**Date.** 2026-12-25

**Context.** `typedRoutes` builds without problems, but next-intl's and Astryx's `Link` accept any path, including one that does not exist.

**Decision.**

- `typedRoutes` stays on.
- Internal links go through a project route helper that is the single typed source of paths (rule A10).

**Consequences.**

- The tenant segment is part of the internal route types but not of public URLs. With an extra leading segment, even `next/link` accepted a wrong path, so the helper is the check that counts.

**Evidence.**

- `spike/m0-core`: `spikes/core/VERIFICATION.md`, "Corrections to the report" item 5.
- `spike/m0-core`: `spikes/core/REPORT.md`, section E4 ("Typed routes").

### DEC-27 — TypeScript and toolchain details

**Date.** 2026-12-25

**Context.** The spikes found settings that the plan did not mention and without which a tool fails, or passes without checking.

**Decision.**

- `skipLibCheck` is `true`. Third-party and generated declarations fail without it; Astryx's types are clean.
- Under `exactOptionalPropertyTypes`, optional props of Astryx, TanStack Query and nuqs are passed with a conditional spread.
- `.node-version` and `engines` pin Node; exact dependency versions come from the pnpm catalog.
- The Astryx CLI is invoked as `pnpm exec astryx`.
- CI runs both `astryx integration check --strict --next` and `astryx integration verify`. Neither alone catches every breakage.
- `CLAUDE.md` exists before `astryx init` runs, otherwise it is not written. The Astryx block is written where the CLI runs: `apps/web/AGENTS.md` and `apps/web/CLAUDE.md`. The root `AGENTS.md` holds the project's rules and points there; the root `CLAUDE.md` is one line, `@AGENTS.md`. `GEMINI.md`, which `astryx init` also creates, is deleted.
- Next.js's automatic writing into `AGENTS.md` is turned off, both blocks of it: `agentRules: false` and `experimental.agentUpgrade: false`.
- Turborepo's `cacheDir` is set, because in a git worktree it otherwise wrote its cache into the main checkout.

**Consequences.**

- The CLI runs from a package that depends on Astryx; from the workspace root it did not find the project's components.
- `--next` enables checks planned for the next minor release, so an Astryx upgrade can add new failures.
- With `agentUpgrade` off, Next.js no longer reminds of its upgrades. A weekly workflow runs `pnpm audit --prod` instead, which reports known vulnerabilities but not new versions.
- `next build` rewrites `tsconfig.json` once; the result is committed.

**Evidence.**

- `spike/m0-infra`: `spikes/infra/REPORT.md`, sections B1 and B6, "Surprises and risks" item 5.
- `spike/m0-core`: `spikes/core/REPORT.md`, section E1.
- `spike/m0-core`: `spikes/core/VERIFICATION.md`, "Corrections to the report" (weakened checks).
- Finding (h), independent verification, 2026-12-25 (section 6).

### DEC-28 — Arabic and right-to-left

**Date.** 2026-12-25

**Context.** Layout, table columns and Astryx's own strings follow the locale. Three things do not.

**Decision.**

- Astryx's Arabic catalog, shipped as `ar-SA`, is registered under `ar`. Registered as `ar-SA` with locale `ar`, it silently falls back to English.
- An Arabic font is added, because the stock theme fonts examined (`neutral` and `stone`) have no Arabic glyphs.
- The chart wrapper owns right-to-left, because Recharts does not mirror: axis side, label order, and isolation of each number with its unit.

**Consequences.**

- Numbers with a unit or sign outside charts need the same isolation or formatting through `Intl`; the spike showed "27.3 k" as "k 27.3".
- The font files examined were those of `neutral` and `stone`; the other stock themes were not added in the spike.
- Chosen in DEC-41. The font was to be chosen in M0's internationalisation PR (doc 06), within these constraints: self-hosted, with no runtime request to a third-party font host; a variable font preferred; loaded so that Latin-only pages do not download it; and within rule U5.

**Evidence.**

- `spike/m0-core`: `spikes/core/REPORT.md`, section E6.
- `spike/m0-core`: `spikes/core/VERIFICATION.md`, section V5.

### DEC-29 — React Compiler and initial performance budgets

**Date.** 2026-12-25

**Superseded in part by DEC-37:** the budgets of the home page.

**Context.** The React Compiler works with Astryx components and the StyleX loader, but it skips a component it cannot compile without reporting it. The spike also measured the first bundle sizes.

**Decision.**

- The React Compiler stays on. A check at each milestone exit finds the components it skips (rule P7).
- The measured sizes are the initial budgets (rule P2).
- Charts are lazy-loaded.

**Consequences.**

- Initial budgets, gzip: home about 271 kB JavaScript and 70 kB CSS; dashboard about 467 kB JavaScript. About two thirds of the difference between the two pages is Recharts and its dependencies.
- The CSS figure was measured with three themes (`neutral`, `stone` and the brand theme). Every added theme's CSS loads on every page, so the CSS budget is re-measured and fixed in M0 PR 2, once all stock presets are registered. The JavaScript figures stay.
- The check is a build with `panicThreshold: 'all_errors'`. In the spike it named one component, in the `kanban-board` template code; the board works but is not memoised.
- Lighthouse was not run, so its baseline is still missing.

**Evidence.**

- `spike/m0-core`: `spikes/core/REPORT.md`, sections E3 and E8.
- `spike/m0-core`: `spikes/core/VERIFICATION.md`, sections V3 and V7.

### DEC-30 — Content-Security-Policy (OPEN, to be decided before M7)

**Date.** 2026-12-25

**Context.** Doc 03 promised a strict Content-Security-Policy. A strict nonce-based or hash-based `script-src` conflicts with static rendering in Next.js 16: each static page carries 12 or more inline scripts with page-specific content, nonces force dynamic rendering, and `experimental.sri` did not remove the scripts. With only the theme script's hash allowed, the page never hydrated.

**Decision.**

- **Not decided.** Interim: ship the other security headers, and a Content-Security-Policy in Report-Only mode.
- Option 1: dynamic rendering with nonces for the authenticated areas, and a looser policy on the static public pages.
- Option 2: wait for framework support.

**Consequences.**

- Until this is decided, the policy reports violations but does not block them.
- MSW together with a strict policy was not tested either.

**Evidence.**

- `spike/m0-core`: `spikes/core/VERIFICATION.md`, section F1 ("Content-Security-Policy").
- `spike/m0-infra`: `spikes/infra/REPORT.md`, "Not verified".

### DEC-31 — Astryx upgrade timing

**Date.** 2026-12-25

**Context.** The roadmap said both that Astryx is upgraded only at the start of a milestone and that an upgrade is an exit criterion of M7. Astryx is in beta and releases often, so upgrades have to be regular but must not disturb work in progress.

**Decision.**

- Astryx is upgraded at the start of every milestone and only then. Security fixes are the exception.
- M7 begins with the upgrade.
- M7's exit criteria include running the latest stable Astryx as of the start of M7.

**Consequences.**

- The audits in M7 run on the upgraded version.
- An upgrade is one PR for all `@astryxdesign/*` packages, with codemods (doc 04 section 1).

**Evidence.**

- Tech lead ruling on the review of PR #2, 2026-12-25. No spike covers an upgrade.

### DEC-32 — Ports for out-of-scope integrations are written when needed

**Date.** 2026-12-25

**Context.** Doc 01 section 5 promised a port for every out-of-scope integration, but doc 03 did not name one for identity verification, email and SMS, accounting sync, or crew and vehicle scheduling.

**Decision.**

- Each out-of-scope integration has a named port in doc 03 section 9: the four above and those already listed there.
- A port's interface and mock adapter are written when the first screen needs it, not before. No speculative code is written.

**Consequences.**

- The list in doc 03 is a list of names and boundaries, not of existing code.
- The rule that no vendor SDK is imported outside its adapter applies to every port from its first use.

**Evidence.**

- Tech lead ruling on the review of PR #2, 2026-12-25; doc 01 section 5. No spike covers the ports.

### DEC-33 — What the first workspace PR settled

**Date.** 2026-12-25

**Context.** M0 PR 1 built the gates of DEC-22 and DEC-24. Two independent reviews then combined several violations in one sample that passed every gate, and found questions the docs had left open.

**Decision.**

- `app`, `features` and `shared` are the only layers in `apps/web/src`. A file outside them, anywhere in the repository, cannot import `app` or `features`. The layers import each other, packages, and listed files from the root of `src`, and nothing else (rule A1).
- Rule U3 covers every element with an Astryx equivalent. The elements that stay allowed are listed in doc 05 section 11.
- Only `shared/api/api-client.ts` may call `fetch` (rule D2).
- The project's own gates have a committed test of themselves: the lint rules, the boundary rules, the suppression check, the repository check, the plain-Node check and the doctor gate. Doc 05 section 11 lists them, and the gates without one.
- The exceptions in `biome.json` are compared with a fixed list, so a new one changes two files.
- Versions are exact everywhere, and a check enforces it, also for `overrides`, `packageExtensions` and `resolutions`. pnpm's release age is stated in `pnpm-workspace.yaml` as one day, and exceptions to it name one exact version.
- `contracts` and `domain` import with the `.ts` extension, and a gate runs them in plain Node.js (rule A4).
- `NEXT_PUBLIC_SITE_URL` has no default in a production build.
- Shared settings and gate scripts are in `tooling/`. There is no `packages/config`.
- The limits of the gates are written down in doc 05 section 11 instead of being implied.

Author's calls, accepted by the tech lead, not review rulings: the pre-commit hook is dropped (the full check is fast when cached and runs in CI); bundle budgets land in M0 PR 2, visual regression in PR 4, Lighthouse in PR 5.

**Consequences.**

- A new file at the root of `src`, a new stylesheet or a new exception is a visible change to a gate.
- When the root layout moves to `[tenant]/[locale]`, the path in the stylesheet-import rule moves with it.
- The known ways around the gates stay open until a review shows that one of them is used.

**Evidence.**

- Pull request #3: gate-by-gate proof and the combined sample.
- Independent reviews of PR #3, 2026-12-25.

### DEC-34 — Route skeleton, tenant resolution and environment as built

**Date.** 2026-12-25

**Context.** DEC-21 decided how a tenant is found, but the spike had a hard-coded one. The roadmap moved the root layout twice: to `[tenant]` in PR 2 and to `[tenant]/[locale]` in PR 3.

**Decision.**

- The route skeleton `[tenant]/[locale]` arrives in PR 2 with the single locale `en`, so that files move once. This is a ruling of the tech lead. next-intl, Arabic and locale negotiation stay in PR 3.
- The host map has every host of the tenant records and `<slug>.localhost`. The latter is there in every build, not only in development, because a production build on one's own machine and the end-to-end tests need it. The name always means the same machine (RFC 6761), so no public host can have it.
- A path without a locale of the app is redirected (307) to the same path with the tenant's locale in front. So `/fr` leads to `/en/fr`, which is a 404.
- What follows a locale that the app has and the tenant does not offer is decided in DEC-38.
- Paths without a page end in a catch-all route that calls `notFound()`, so that a 404 has the look of the tenant. Next.js's `global-not-found` is experimental and does not know the tenant.
- The demo-link override is not built. A cookie would give one URL two versions of its HTML, which DEC-21 rules out, and a tenant in the path would need a second form of every link. A preview shows `DEFAULT_TENANT`.
- The environment is split: `env.ts` for the browser and `env.server.ts` for the server, guarded by the package `server-only`. The schema is a third file, because `next.config.ts` runs outside the server and cannot load a guarded one.
- `DEFAULT_TENANT` has no default in a production build.
- Next.js stores the page of `[tenant]/[locale]` for every path that reaches it, its 404 included. So a path that is not for a tenant must never get there:
  - `app/api/[...path]` answers every unknown path below `/api/` with a plain 404 that no cache stores. M0 PR 4 gives it the error format of the API.
  - The proxy leaves out only `/_next/static/`, `/_next/image`, `/api/` and `/favicon.ico`. Any other path below `/_next/` ends in the 404 of the tenant, for which one page is stored in all.
  - A rewrite in `next.config.ts` sends unknown names below `/_next/static/` to the same plain 404.
  - `api` and `www` are reserved, so no tenant can have them as its slug. `_next` is no DNS label and is rejected for that reason. The locales are not reserved: a slug never appears in a public path, only in the path that the proxy rewrites to, where it always comes before the locale. Reserving them would also make an existing tenant invalid when its slug becomes the code of a new locale.
- A path that is no valid URL, such as `/en/%zz`, gets status 400 from the proxy. Next.js would answer with 500 as soon as an app has a route with a parameter; `main` had none and answered 404.

**Rulings of the tech lead, for later.**

- **Unknown hosts (exit criterion of M8).** In production, a host that belongs to no tenant gets a 404 and not the default tenant, and `DEFAULT_TENANT` becomes optional there. Otherwise a domain attached by mistake shows the shop of another company.
- **Reverse proxies.** Whoever runs the app behind a proxy of their own must pass `Host` on unchanged. `X-Forwarded-Host` is ignored on purpose, because anyone can send it.
- **Shared caches.** The HTML differs by host and carries no `Vary: Host`. Every shared cache in front of the app must have the host in its key.
- **List of customers.** Next.js writes the slugs of all prerendered tenants into the public file `_ssgManifest.js`. That is harmless for demo tenants and a list of customers later. M8 decides whether tenants are prerendered at all.

**Consequences.**

- A Vercel project needs `DEFAULT_TENANT`, or its build fails.
- `known-layers-only` allows `env.server.ts` and the built brand theme, and no longer `astryx-themes.ts` (DEC-36).
- When a page inside `[tenant]/[locale]` calls `notFound()`, Next.js sends an empty page with status 404 in this setup, and the browser renders the rest. Until the scripts have run, the page is blank and white, also in dark mode, and it stays blank without JavaScript. Only then does the visitor see the 404 of the tenant.
  - This will also apply to real pages that call `notFound()`, for example for a product that does not exist.
  - It does not apply to `/_not-found`, the page of Next.js for paths outside a tenant, such as `/favicon.ico`. That one is prerendered and readable without scripts, but it has no tenant.
- An app that is bound to a loopback address does not work with this proxy: every page redirects without end.
  - That is so for `next start --hostname 127.0.0.1` and for `::1`. It is also so when a reverse proxy on the same machine is in front. By the cause below it must also be so for any other `127.x.x.x` and for a standalone build with `HOSTNAME=127.0.0.1`; neither was tried.
  - The cause is in Next.js 16.5.3. It turns a loopback host into `localhost` in the URL that the proxy gets, compares the rewritten URL with the address it was started with, takes the rewrite for one to another server, and sends the request through the proxy a second time.
  - To accept connections from the same machine only, use `--hostname localhost`, and `localhost` as the upstream of the reverse proxy too. Or keep the default, or `0.0.0.0`, behind a firewall.
- Below `/api/` and `/_next/static/`, where the proxy does not run, a malformed path still gets status 500 from Next.js. Nothing is stored for it.

**Evidence.**

- `apps/web/src/proxy.test.ts`, `apps/web/src/shared/tenant/tenants.server.test.ts`, `apps/web/src/env.schema.test.ts`, `apps/web/e2e/tenants.spec.ts`.
- `apps/web/e2e/server-cache.spec.ts`: hundreds of unknown names below each kind of path add no file to the build folder and no line to the log, and no answer allows a shared cache to keep it. Without the API route, the rewrite, the matcher or the change of DEC-36 it fails. In the review of PR #4, 300 requests each to three kinds of path had left 2,785 files.
- The pull request of M0 PR 2: a client component that imports `env.server.ts` fails the build.

### DEC-35 — The inline script and cookie of the colour mode

**Date.** 2026-12-25

**Context.** DEC-20 needs an inline script and a cookie that browser code writes. Biome rejects both, and rule T9 allows an exception only in `biome.json` with a decision.

**Decision.**

- `dangerouslySetInnerHTML` is allowed in `shared/theme/inline-script.tsx` and nowhere else. It is the one inline script of the project. Its text is a constant in that file, without any data of a tenant or a visitor, and the component takes no props, so it cannot run other code.
- The other usual ways to add a script or HTML are rejected by lint: the `script` element, `next/script`, an assignment to `innerHTML` or `outerHTML`, and `insertAdjacentHTML`. Doc 05 section 11 lists what stays possible.
- `document.cookie` is allowed in `shared/theme/color-mode-cookie.ts` and nowhere else, neither to write nor to read, and the browser's `cookieStore` is not allowed at all. A variable of that name is, because the docs of Next.js use it for the result of `cookies()`. The Cookie Store API that Biome suggests is asynchronous, so a reload right after a choice could miss it, and it needs a secure context.
- The cookie `gy-mode` holds `light`, `dark` or `system`. "System" is stored too, because the default mode of a tenant can be another one. The demo tenant Sahra has the default mode dark, so that the tests cover this.
- Where a browser refuses access to cookies, as in a sandboxed frame, the page shows the default mode and a choice lasts until the page is loaded again. There, every access to `document.cookie` throws, and an error in the root layout replaces the page with `global-error.tsx`. So the functions of that file and the inline script catch it.
- The `color-scheme` of `<html>` is a StyleX rule with an attribute selector, given to the element with `{...stylex.props(…)}`, as `<body>` has its colours. Rule U5 forbids the props `className` and `style` that somebody writes, not StyleX.
- The script sets `data-gy-mode`, which is ours (DEC-20), and also `data-astryx-scheme`. The second is private to Astryx, but the rules of a generated palette for coloured cards and secondary text depend on it. Without it, those parts follow the operating system until React starts.
- The mode switch is a `RadioList`. A `SegmentedControl` makes the home page 53 kB larger and shows no label (rule F2).

**Consequences.**

- An Astryx upgrade can rename the private attribute. The flash test compares the attributes of `<html>` before and after React starts, so it fails then.
- Static HTML cannot know the choice, so the switch shows "System" until React starts. The colours are right from the first frame.

**Evidence.**

- `apps/web/e2e/color-mode.spec.ts`: eleven combinations of tenant, cookie and operating system, with every script held back and the processor slowed down six times. The four of Northlight with a cookie fail with `useEffect`, without the script, and without the second attribute. The two of Sahra without a cookie fail when the static HTML lacks the attributes of the default mode. Three more cases have a browser that refuses cookies: they fail when the layout effect reads the cookie without the guard.

### DEC-36 — A page loads only the theme of its tenant

**Date.** 2026-12-25

**Context.** The generated `astryx-themes.ts` imports the CSS of every registered theme and puts every theme object into the scripts. With all eight themes that is on every page, although the stylesheet of the tenant already has the complete theme. Measured on the home page, gzip, with a `SegmentedControl` as the mode switch in both cases:

| | CSS | JavaScript |
|---|---|---|
| All themes on every page | 107.2 kB | 317.3 kB |
| Only the tenant's theme | 65.9 kB | 294.6 kB |

**Decision.**

- **Extended by DEC-41:** a tenant has one stylesheet for each of its locales, `<slug>.<locale>-<hash>.css`.
- A page loads Astryx's core CSS, the font declarations of the stock themes and the stylesheet of its tenant. This changes rule U5 and the part of DEC-18 about `astryx-themes.ts`: `globals.css` imports the `fonts.css` files, and app code does not import the generated module.
- The themes are still registered with `astryx theme add`, for the CLI and doctor. A unit test keeps the register, the presets of the contract and `preset-themes.ts` the same.
- The server gives the browser the theme object of the tenant, marked as built and without icons. The icons come from `neutral`; all presets have the same ones, and a unit test checks it.
- The hash in the URL covers the generated CSS and nothing else. DEC-21 named the inputs (accent, Astryx version, brand theme version). The CSS follows from all of them, and also from the preset and the generator, and nobody has to remember to raise a version.
- The layout loads the stylesheet with `preinit` from `react-dom`, which puts a blocking `<link>` into the static HTML. A `<link>` element would need a lint exception.
- The route of the stylesheet runs on request, and the generated theme is remembered with `'use cache'`. It must not have `generateStaticParams`: with it, Next.js stores the answer for every name that anyone asks for, a 404 included.
  - The current file name of a tenant gets the CSS, which a browser and a CDN may keep for a year. The header has `s-maxage` as well as `max-age`, because Vercel's CDN keeps the response of a function only with it. Without it, every first visit would wait for a function before the first paint.
  - An old file name of a known tenant gets the current CSS too, with `no-store`. HTML that is older than a change of the accent or than a deployment therefore keeps its styles, because the name of the theme in it stays the same. It is not a redirect to the current name: during a deployment, an old and a new server could send the browser back and forth.
  - Any other name is a 404 that no cache stores.
- The preset `gothic` cannot be chosen for a tenant, because it has no light version and there is no way yet to fix the mode of a tenant. With another mode, its dark surfaces would get the accent colours for light ones. It stays registered with the CLI.
- The records of all tenants stay on the server. `shared/tenant/tenants.server.ts`, guarded by `server-only`, is the one source for server code; a client component gets the few values it shows as props. dependency-cruiser rejects an import of the records or of `preset-themes.ts` by any other file, except tests. That includes the other modules of `packages/mock-api`, through which the records could reach a browser; one that only a server loads can be added to the rule by its name. An end-to-end test looks for the ids, names, hosts and accents of the tenants in the scripts of the build. `env.schema.ts` reads the records as well, because `next.config.ts` cannot load a guarded module.
- The absolute URLs in the metadata of a page start with the primary host of its tenant, the first one in its record. The home page names it as the canonical address.
- The generated theme files are committed, and the gate `themes` generates them again and compares.

**Consequences.**

- A new preset costs a page nothing but its font declarations. Those of `gothic` are still loaded, although no tenant can have it.
- After a start of the server, the first request for the stylesheet of a tenant waits until the theme is generated: 14 to 32 ms, measured in the review of PR #4.
- `useTheme` reads the tenant's values, not those of the brand theme as DEC-21 says.
- The HTML grows by about 5 kB, gzip, because it contains the theme object.
- The icons are imported from the main entry of `@astryxdesign/theme-neutral`, which adds 9 kB of JavaScript for a theme that is not used. The smaller entry `/built` is only accepted by doctor together with the theme's CSS (DEC-22).
- For a tenant, the accent replaces the amber of the brand theme, which is all the brand theme changes today. So the presets `gaffyard` and `neutral` look the same with the same accent.

**Evidence.**

- `apps/web/src/astryx-themes.test.ts`, `apps/web/src/shared/tenant/tenant-theme.test.ts`, `apps/web/e2e/tenants.spec.ts` (cache headers and an old name; nothing is painted before the stylesheet is there), `apps/web/e2e/client-bundle.spec.ts`.

### DEC-37 — Size budgets

**Date.** 2026-12-25

**Superseded in part by DEC-42:** the budget of the 404 page, a budget for each language of the home page, and fonts.

**Context.** DEC-29 took initial figures from the spike and left the CSS figure to be fixed once all presets are registered.

**Decision.** The gate `budgets` goes through every page that the build lists in `app-paths-manifest.json`. Sizes are after gzip (level 9; 1 kB is 1,000 bytes).

- **A page with prerendered HTML** is measured by the scripts and stylesheets in that HTML. The stylesheet of the tenant counts; the script gets it from the built app, which it starts for this.
- **A page without HTML of its own** is rendered on request or ends in `notFound()`. It is measured by what Next.js's manifests list for the page, its layouts and their `not-found`, `error` and `loading` files, and for Next.js itself. Its budget must say `from: 'manifests'`, so that this is a visible choice. For the home page both ways give the same scripts. The manifests do not have the stylesheet of the tenant, which adds about 10 kB of CSS.

Each budget is about 5% above the measured size:

| Route | JavaScript | CSS |
|---|---|---|
| `/[tenant]/[locale]` | 264 kB (measured 251.1) | 70 kB (measured 65.9; 66.1 with the heaviest preset, `butter`) |
| `/[tenant]/[locale]/[...path]`, the 404 of a tenant, from the manifests | 212 kB (measured 201.7) | 58.5 kB (measured 55.5), without the stylesheet of the tenant |
| `/_not-found`, which has only Next.js and React | 145 kB (measured 137.4) | none |

- This replaces the 271 kB JavaScript of DEC-29 for the home page. The figure for the dashboard stays until there is one.
- A page without a budget fails the gate, whether it is static or rendered on request, and so does a budget without a page. Only `/_global-error` has no size; it is marked as an error shell.
- A manifest with another shape than expected fails the gate.
- **Not counted:** scripts that load later, on an interaction or through `next/dynamic` with `ssr: false`; fonts and images; and the size of the HTML.
- **Not enforced:** that a higher number comes with a decision. The numbers are in one place, and a reviewer has to ask for the decision (doc 05, section 11).

**Consequences.**

- Before this change the home page had 216.2 kB JavaScript and 57.7 kB CSS, with one theme and no control on it. The `RadioList`, the first interactive control, accounts for 25.4 kB of the difference in JavaScript; other controls share much of that code.

**Evidence.**

- `tooling/check-budgets.ts`, `tooling/lib/budgets.test.ts` and `tooling/scripts.test.ts`.
- The pull request of M0 PR 2: with a `SegmentedControl` on the home page the gate fails with 303.5 kB.

### DEC-38 — Locale routing without next-intl's middleware

**Date.** 2026-12-25

**Context.** Doc 03 planned `createMiddleware` of next-intl inside `proxy.ts`. DEC-34 rules out `X-Forwarded-Host`, and a page with `Set-Cookie` is not kept by a CDN. What the installed source of next-intl 4.17.5 does:

| | next-intl's middleware, by default | Needed here |
|---|---|---|
| Host | Prefers `X-Forwarded-Host` to `Host`, for its domains and for the `Link` header with the other languages; also reads `X-Forwarded-Proto` | `Host` only |
| Cookie | Sets `NEXT_LOCALE` when the page has another language than the cookie or the browser asks for | No `Set-Cookie` on a page |
| Language | From the cookie, then from `Accept-Language` | The same answer for everyone |
| Malformed path | Passes it on | Status 400 |
| Rewrite | To `/<locale>/…`, with a request header for the locale | To `/<tenant>/<locale>/…` |

Cookie, detection and the `Link` header can be switched off. After that, and without `domains`, what is left is one redirect and a rewrite that knows no tenant, with no 400 for a malformed path.

**Decision.**

- `proxy.ts` does the locale routing itself, in the same function as the tenant rewrite. next-intl's `routing`, `middleware` and `navigation` are not used.
- **A tenant offers a list of locales.** `locales` is part of the tenant record, and the contract requires that `defaultLocale` is one of them. Sahra offers `ar`, its default, and `en`. Northlight offers `en` only: it is a US house (Y4), and with it every test run has a tenant for which `/ar` does not exist.
- **No language negotiation, not even on `/`.** `/` is a 307 to the default locale of the tenant. A redirect by `Accept-Language` would need `Vary` or `no-store`, would send crawlers to a language by accident, and saves a visitor one click on the language switch. Rejected: negotiation on `/` alone.
- **A locale that the tenant does not offer** (`/ar` at Northlight) is rewritten to an unknown page below the default locale, so the visitor gets a 404 at the same address, in a language of the tenant. Rejected: a redirect to `/en`, which hides a wrong link, and the redirect to `/en/ar`, which `/fr` gets.
- The locale comes from the root params. next-intl's default reads it from a request header, which would make every page dynamic.
- The metadata of a page names every language that the tenant offers (`hreflang`), and as `x-default` the page in the default locale of the tenant, all with the primary host of the tenant.
- The language switch is a set of links rendered on the server. A page gives it its own path through the route helper, so it keeps the page. It does not keep the query string.

**Consequences.**

- A new form of routing, such as translated paths, has to be written here.
- **Root params do not exist in Server Actions and Route Handlers** (Next.js docs, `next-root-params`), so `getTranslations` and `getFormatter` fail there. An action returns a code that the page translates, or it builds a translator from `intlConfig(locale, timeZone)` with a locale that it has validated.
- `getTranslations({ locale })` with another locale than that of the page throws. Before that check it gave the language of the page without a word.
- The raw HTML of a 404 still has no `lang` and no `dir`, because it is the empty page of Next.js that DEC-34 describes. The browser sets both when the scripts run. A 404 also has no `Cache-Control`, so a CDN may apply a default of its own. A rewrite with status 404 to a normal page was considered; Next.js 16.5.3 drops the status of a rewrite.

**Evidence.**

- next-intl 4.17.5, `dist/esm/production/middleware/`.
- `apps/web/src/proxy.test.ts`, `apps/web/src/shared/tenant/page-alternates.test.ts`, `apps/web/e2e/languages.spec.ts`, and `apps/web/e2e/server-cache.spec.ts` with paths below `/ar/` for both tenants.

### DEC-39 — Message catalogues

**Date.** 2026-12-25

**Context.** A missing message must fail a gate, and the texts must not use up the JavaScript budget.

**Decision.**

- **The catalogues are TypeScript modules** in `shared/i18n/messages/`, in ICU MessageFormat, with `as const`. TypeScript gives a string from a JSON file the type `string`, and next-intl's typed arguments then need generated declaration files. A translation tool that wants JSON gets an export when there is one.
- **The same keys everywhere:** `ar` is checked against the keys of `en` by its type, in both directions. A unit test requires, in each plural of a message, every form that the language has, which for Arabic is six.
- **A call must give the arguments that any language needs.** The message type is the union of the catalogues. What finds an argument that differs between the languages:

  | Difference | `typecheck` | Unit test |
  |---|---|---|
  | Renamed or added in one language | Fails at the call, which does not give the new argument | Fails |
  | Dropped in one language | Passes | Fails |

  `typecheck` runs with `--incremental false`. With the cache that `tsc` keeps in `tsconfig.tsbuildinfo`, a call was not checked again after a change of a catalogue, because the types reach it only through the declaration of the module `next-intl`. So a wrong name passed on a developer's machine and would have failed in CI.
- **A message that is missing or cannot be formatted throws,** so that a build fails and does not publish the key as text. This holds only while pages are prerendered. The first page that formats data at run time must come with a localised `error.tsx`, or a bad value shows visitors the error page of Next.js.
- **The catalogues are for the server only.** `intl-config.ts` is guarded by `server-only`, and dependency-cruiser lets no other module import a catalogue, except tests.
- **The name of a language in itself** is in the table `locales`, once, because it is the same in every catalogue.
- **Texts are rendered on the server.** A client component gets its texts as props. With a `NextIntlClientProvider` and one `useTranslations` the home page has 12.3 kB more JavaScript (269.0 kB, over its budget).
- **Hard-coded text is a lint error** (`no-hardcoded-copy`): text in JSX, and literals in props and object properties with a name such as `label`, `title` or `header`.
- **The install scripts of `@parcel/watcher` and `@swc/core`,** which come with next-intl, stay off (`allowBuilds`). Both packages load a prebuilt binary; the scripts only build one from source or fall back to WebAssembly.
- **No pseudo-locale yet.** Every visible text on an Arabic page is searched for Latin letters instead, apart from the name of the tenant and of the language English. It finds the same hard-coded strings without a third catalogue. It does not find truncation.

**Consequences.**

- The lint rule knows names of props, not meanings, so it can be avoided (doc 05, section 11).
- A form with many texts passes many props. Then a provider with the messages of that one feature is the next step, with the 12.3 kB in the budget.

**Evidence.**

- `apps/web/src/shared/i18n/messages.test.ts`, `apps/web/src/shared/i18n/intl-config.test.ts`, `tooling/lint-fixtures`, `apps/web/e2e/client-bundle.spec.ts` (samples of both catalogues are not in the scripts), and the rule `message-catalogues-only-on-server` with its fixtures.

### DEC-40 — Latin digits in Arabic, named in the locale

**Date.** 2026-12-25

**Context.** `Intl` chooses digits for `ar` from its locale data, and Node.js and a browser can have different versions of it. The default also differs by region: `ar-EG` has Arabic-Indic digits, `ar-AE` Latin ones.

**Decision.**

- The locale for `Intl` names its digits: `ar-u-nu-latn` and `en-u-nu-latn`, as `format` in the table `shared/i18n/locales.ts`. next-intl and `Money` get this value. Astryx gets it on Arabic pages only; an English page has no provider of Astryx and uses its default, `en`.
- The digits are Latin. That is usual in business in the Gulf, where the Arabic demo tenant is, and serial numbers, order numbers and phone numbers have them too. This is a default of the product, which the owner can revisit for each tenant: one in Egypt or Saudi Arabia may want Arabic-Indic digits.
- Dates use the time zone of the tenant. `timeZone` is part of its record, and the contract rejects a name that `Intl` does not know.

**Consequences.**

- With the ICU of Node.js 24 and of Chromium, `ar` alone gives Latin digits as well. So without the pin no output changes today, and the tests check the pin itself.
- The month names are those of `ar`: يناير and not كانون الثاني.

**Evidence.**

- `apps/web/src/shared/i18n/locales.test.ts`, `apps/web/src/shared/i18n/intl-config.test.ts`, and `apps/web/e2e/languages.spec.ts`: the texts with dates and amounts, and the order of digits and currency inside an Arabic sentence.

### DEC-41 — Fustat as the Arabic font

**Date.** 2026-12-25

**Context.** DEC-28 asks for a self-hosted Arabic font within rule U5, a variable one if possible, that Latin pages do not download. Astryx's theme `gothic` already brings one: Fustat, under the Open Font License. Its declarations are in `globals.css` since DEC-36.

| Font, Arabic letters only | Bytes |
|---|---|
| **Fustat from `gothic`, one file for each weight** | 15.5 to 16.1 kB each; the home page loads three, 47.7 kB |
| Fustat, variable | 30.4 kB |
| Readex Pro, variable | 21.5 kB |
| Cairo, variable | 28.5 kB |
| Noto Sans Arabic, variable | 162 kB |
| IBM Plex Sans Arabic | 38.7 kB for each weight |

**Decision.**

- Fustat from `gothic`. It needs no new dependency, no new stylesheet and no change of U5 or of the Content-Security-Policy. It has `font-display: fallback` and a `unicode-range`, so a page without Arabic letters does not load it. The price against a variable font is up to 17 kB on the first visit.
- It is applied through the theme. The theme of a tenant for an Arabic page has Fustat as the second family in every font stack but that of code. Latin letters and digits stay in the font of the preset. The two font tokens alone are not enough:
  - `butter` and `y2k` name a font of their own in the rules for `display-1` to `display-3`;
  - five presets repeat the tokens for touch screens below 1024 px, so there the Arabic font was missing on phones.
- So a tenant has one theme and one stylesheet for each locale: `tenant-<slug>-<locale>` and `<slug>.<locale>-<hash>.css`. The names of the themes differ because both stylesheets can be on one page: after a change of the language, Next.js keeps the page before it. On an English page the name العربية in the language switch is in a font of the system, by choice: Fustat would cost every English page a file for one word.
- Optional ligatures are off on Arabic pages. Fustat stacks pairs such as تح and يج, which are hard to read at the sizes of a user interface. The joining of letters does not depend on them.

**Consequences.**

- Nothing preloads the font, so on a slow first visit the text changes from a system font to Fustat, or stays in the system font for that visit (`fallback`). A preload is not worth it (DEC-56).
- The font leaves with an Astryx update that changes `gothic`. The end-to-end test of the fonts fails then.
- An English page loads nothing of the Arabic one before the click (DEC-54). Until M0 PR 5 it was about 18 kB, 9.9 kB of it the stylesheet.
- A stylesheet name of the old form, `<slug>-<hash>.css`, is a 404. Nothing is deployed that could ask for one.

**Evidence.**

- `apps/web/src/shared/tenant/tenant-theme.test.ts`, `apps/web/e2e/languages.spec.ts`: an English page loads no Arabic font, an Arabic one does, all from the host of the tenant.

### DEC-42 — Budgets for languages and fonts, and smaller chunks

**Date.** 2026-12-25

**Context.** Astryx's Arabic catalogue has 12.2 kB. The 404 page got a link to the home page, which brings Astryx's `Link` with its tooltip to every page. Turbopack also gave the home page and the 404 page of the layout a copy each of the code they share, because it only splits off a chunk of 20 kB or more. All three together: 272.7 kB in English and 288.8 kB in Arabic.

**Decision.**

- **`turbopackChunking.minChunkSize` is 5,000 bytes.** That removes the copies, 16 kB on every page. The price is requests: 23 script files instead of 16 in English, 24 instead of 18 in Arabic.

  | Chunk size | Home page, English | Home page, Arabic |
  |---|---|---|
  | Default | 272.7 kB | 288.8 kB |
  | 10,000 | 263.0 kB | 279.1 kB |
  | **5,000** | 256.7 kB | 269.1 kB |

  10,000 removes about 10 of the 16 kB and passes the budgets too, with 1 kB left in English. Measure again at every upgrade of Next.js.
- **The Arabic catalogue is loaded only on Arabic pages,** as a script of its own. As part of the layout it was on every page.
- **The home page has a budget for each language.** English keeps its limit. A page in a language without a budget fails the gate.
- **Fonts have a budget,** in bytes of the files. The gate takes the families from the font tokens in the stylesheet of the tenant and counts all weights of the first one that has the letters of the language, Latin and, on Arabic pages, Arabic. A browser loads only the weights it needs, so this is the most it can be. Only body and heading text count. Not counted: the code font (JetBrains Mono, 86.8 kB for four weights in most presets), a font that a preset names in the rules of a component, and a `fontFamily` in `stylex.create`.
- **The 404 page links to the home page with Astryx's `Link`,** which takes it from 204.1 to 230.9 kB.
  - Rejected: `next/link`, 204.7 kB. Rule U3 wants Astryx's components, and typed routes reject the public paths.
  - Rejected: Astryx's `Button` with `href`, 240.6 kB.
  - Most of the 26.8 kB is the tooltip of `Link`, also when a link has none. A tooltip that loads when it is needed is a candidate for `astryx gap-report`.

| Page | JavaScript | CSS | Fonts |
|---|---|---|---|
| Home page, English | 264 kB (measured 256.7; before 251.1) | 70 kB (measured 66.0) | 127 kB (measured 45.7 Northlight, 120.8 Sahra) |
| Home page, Arabic | 282 kB (measured 268.9) | 70 kB (measured 64.3) | 194 kB (measured 184.5) |
| 404 of a tenant, from the manifests | 242 kB (measured 230.9; before 201.7) | 58.5 kB (measured 55.5) | not known |

**Consequences.**

- `turbopackChunking` is an experimental setting. If it goes away, the sizes are those of the default above and the gate fails.
- The manifests list neither the fonts nor the Arabic catalogue, so an Arabic 404 page really loads about 243 kB of JavaScript.
- The home page has the same code as the link on the 404 page, so a visitor who follows it does not load it again. A shell with links in the layout (M0 PR 5) will bring it to every page anyway.

**Evidence.**

- `tooling/lib/budgets.test.ts`, `tooling/scripts.test.ts`. The pull request of M0 PR 3 shows the failing gate for a heavier font and for a language without a budget.

### DEC-48 — The shared components of M0

**Date.** 2026-12-25

**Context.** Doc 06 asks for a `DataTable` composition, `PageHeader`, `StatusBadge`, and state components for loading, empty and error. The first screen that needs them is the Locations slice.

**Decision.**

- **`DataTable`** has the states of a list, sorting by one column, and cursor pagination. It keeps no state: the server sorts and pages (rule D7), and both are in the URL. For the pages, that is the list of the cursors so far, because a page number alone finds no cursor. It has no props for filters, selection or row clicks, because no screen needs them yet.
  - `rows` is `undefined` until the first answer. The headers stay in place while rows load, so nothing moves.
  - An error stands above old rows, or takes the place of the table when there are none.
  - Only the page before and the page after can be reached, because a cursor leads nowhere else. A total is shown if the server sends one.
  - The pagination is always there when it is passed, also below an error, and ignores its buttons while rows load. So the focus stays on the button, no page is asked for with an old cursor, and there is a way back from a page that fails.
  - When the focused control goes away, as after trying again, the table as a whole takes the focus.
  - Column keys and sort keys are apart: `sortKey` is typed with the orders that the server knows.
  - A column is at least 140 px wide unless it says otherwise, so that words stay in one piece. A narrow screen scrolls inside the table.
- **`PageHeader`** is the title, the description and the actions. Its `ref` is the title, so that a shell can move the focus there after navigation (rule I5). Breadcrumbs belong to the shells.
- **`StatusBadge`** is Astryx's `StatusDot` with its text, not a `Badge`: Astryx advises against a solid badge that repeats in every row.
- **`LoadingState` and `ErrorState`** announce themselves. `ErrorState` is Astryx's `Banner` as an alert with a button to try again.
- **There is no component of our own for the empty state.** Astryx's `EmptyState` does all of it, and a wrapper would only rename it (rule U6). `DataTable` requires one, so no list forgets it. It needs `headingLevel={2}` below the title of a page: its default leaves a level out.
- **The tests of `packages/ui` run the React Compiler,** as the app does. Astryx's table plugins read their settings through a ref, so a table can work without the compiler and stand still with it. No such fault was found: only one test needs the compiler, the one that shows that cells are not rendered again when nothing changed.

**Consequences.**

- `ErrorState` does not know the codes of the API. The feature chooses the text by the code.
- A column of buttons needs a header text too, with `isHeaderHidden`.
- In the preset `stone`, the dots of success, warning and error differ in contrast by 1.01 to 1.05 only, in both modes. Their text carries the status. This is open for the work on themes.

**Evidence.**

- `packages/ui/src/*.test.tsx`: axe on each state in light and dark, in both directions; sorting, trying again and sideways scrolling by keyboard.

### DEC-49 — Pictures of pages and of components, for two systems

**Date.** 2026-12-25

**Context.** Doc 03 asks for visual regression in `pnpm check`. macOS and the Linux of CI draw text differently, so one set of pictures cannot serve both. Docker was not available.

**Decision.**

- **Pages: Playwright,** against the production build, in `apps/web/e2e/visual.spec.ts`. Each page is compared for each site and language, in light and dark, at 360, 768 and 1280 px. The two narrow ones are touch devices.
- **Components: every template of `packages/ui`,** in `packages/ui/test/showcases.test.tsx`. Vitest Browser Mode takes the pictures through Playwright, in the looks of both demo tenants, at 800 px. `DataTable` and `PageHeader`, whose layout changes, also at 360 px.
  - Rejected: a route in the app for the templates. It would need a budget and would ship to production.
  - Rejected: a second server that only shows the templates. Browser Mode is one already.
- **Each system has a set of its own, and both are in the repository:** `pictures/linux` for CI and `pictures/darwin` for the development machine. A third system has none, so its check fails.
  - Rejected: pictures for Linux only. The check on the development machine would then compare nothing, and `pnpm check` would not mean the same as in CI.
- **`tooling/visual/settings.ts` lists every page, site, mode, width and template,** and `tooling/lib/pictures.ts` lists them again. So a picture goes away only with a change of both. `repository` fails for a missing picture of either system, for one that is not in the list, for a template that is not, and for a picture of more than 200 kB.
- Fixed for every picture: time zone, browser language, one device pixel for each CSS pixel, reduced motion. Both tools stop animations and wait until two pictures in a row are the same. The fonts come from the repository's packages.

**Consequences.**

- A change that can be seen needs new pictures from both systems (DEC-51).
- 72 pictures for each system, 36 of pages and 36 of components: 1.08 MB for Linux and 1.25 MB for macOS, the largest 42 kB. Since PR 5 there are 90, with operations as the page of the shell with a side bar. Git keeps every old version: a change of all of them adds about 2.2 MB, of one component about 0.14 MB. Each new page adds 36 pictures, 18 for each system. Before M2, a page needs a way to say which looks are pictured.
- A new version of the browser, of macOS or of the runner image can change them all.
- Six pictures of each system show text in a font of the system: `home-sahra-en-*`. The name of the Arabic language is on that English page, and no font for it is loaded there (DEC-41). All others use fonts of the repository only.

**What can go wrong with two sets.**

- CI compares the pictures for Linux only. Of those for macOS it checks the names, so an old set can reach `main`. It shows at the next `pnpm check` on a Mac.
- Someone without a Mac cannot finish a change that can be seen.
- Two versions of macOS can draw the same page differently.

**End of the two sets.** The project changes to pictures for Linux only with the first contributor who has no Mac, or with the first update of macOS or of the runner image that breaks a set, whichever comes first.

**Evidence.**

- `tooling/lib/pictures.test.ts`, `tooling/scripts.test.ts`.

### DEC-50 — How different a picture may be

**Date.** 2026-12-25

**Decision.**

- **No pixel may differ, by any amount.** The threshold of pixelmatch is **0** in both tools.
- **Pixels at a smooth edge count too.** By default pixelmatch leaves out pixels that it takes for anti-aliasing. With that, a radius of 11, 12 or 13 px instead of 10 failed no picture of a component, and a line of 1 px could change its colour. Vitest has an option against it, `includeAA: true`. Playwright has none, so the suite of the pages takes a second picture after `toHaveScreenshot` and compares it with the file byte by byte.
  - Rejected: only the second picture. `toHaveScreenshot` waits until the page is stable and shows where a difference is.
  - Rejected: a threshold of 0.01, the first choice. It let changes of 2 levels of grey, 4 of red, 3 of green and 7 of blue pass, out of 256. Playwright's default of 0.2 lets 52, 93, 75 and 157 pass.
- **Text is drawn without subpixel smoothing** (`--disable-lcd-text`). Linux uses it by default, with coloured edges, and they were not the same on every run. So the pictures do not show how text is smoothed for a visitor on Linux. macOS does not use it, and its pictures did not change.
  - Measured in CI, each page 20 times: with it, one of the 36 differed by 2 pixels in 5 of its 20 pictures, and another picture of the same page did not help. Without it, all 720 were the same byte by byte, and two runners took the same 72 files.
  - Rejected: a threshold for the pages, which was the way back if exact pictures were unstable. It would hide real differences too.
- The settings are in `tooling/visual/settings.ts`, and a second time in `tooling/lib/pictures.ts`. `repository` compares the two. In the configurations and tests of the two suites it also rejects options that hide a difference, such as `mask:`, and options that leave tests out, such as `grep` or `exclude`. It requires both suites, their calls that compare, and the commands `test:e2e` of the app and `test` of `packages/ui`.
- **Each suite counts what it compared** and fails when a picture of the list is not among it: Playwright with a reporter, for a run of all tests, and Vitest with a last test.
- A higher number needs a decision record. An unstable picture is a problem of the page or of the test.

**Consequences.**

- Nothing evens out a difference between two versions of the browser or of the system. If a set turns out to be unstable, these are the next steps, each with a new record: `includeAA: true` with 0.005, then with 0.01, which still found every step of the radius. For the pages, 0.005 without the second picture, and the gap written down.

**Evidence.**

- The pull request lists changes that failed, among them 1 px of a radius and one level of each colour channel.
- The pull request also lists five runs of CI in a row that passed with these settings.

### DEC-51 — New pictures are made on purpose

**Date.** 2026-12-25

**Decision.**

- **The check never writes a picture.** A missing one is a failure, on every machine (`updateSnapshots: 'none'` in Playwright, `update: 'none'` in Vitest; on a development machine, both write it by default).
- **`pnpm pictures:update` takes them for the system it runs on.** It is not part of `pnpm check`. Both suites refuse any other update, such as `turbo run test -- -u`: the command sets a variable that they ask for.
- **CI takes the pictures for Linux.** When the check fails, the job runs the same command and offers the result as the artifact `pictures-linux`. It has no permission to write to the repository. A person downloads it with `pnpm pictures:download <run id>`, looks at it and commits it (doc 05, section 8).
  - The run of a pull request decides what is in the artifact, and anybody can open one. So the command copies nothing but PNG files whose names are in the list, and names everything else.
  - The pictures are offered only when all of them were taken. What the failed check saw is in a second artifact, `picture-differences`.
  - Rejected: a job that commits. Nobody would have to look.
  - Rejected: a workflow started by hand. GitHub offers one only when it is on `main` already.

**Consequences.**

- The first run of a pull request that changes how something looks is red.
- The pictures are taken after any failure of the check, also one that has nothing to do with them. That makes a failed run longer.

### DEC-52 — The application shells and what they cost

**Date.** 2026-12-25

**Context.** Doc 06 asks for four shells from the templates of Astryx. The components of a shell are client components, so every page pays for them. Measured with a page that has nothing else, in English, JavaScript after gzip:

| | JavaScript |
|---|---|
| A page with a heading | 247.6 kB |
| With `AppShell` | 299.5 kB |
| With `AppShell` and `TopNav` | 342.8 kB |
| With `AppShell` and `SideNav` | 358.8 kB |
| `TopNav` without `AppShell` | 305.1 kB |

The two rows with `TopNav` have Astryx's `TopNavHeading`, which this record then does without.

**Decision.**

- The storefront is the template `shell-top-nav`, operations and back office are `shell-side-nav`, and the portal is `shell-nav`, which adds a bar with the name of the rental house. Each area has its own `layout.tsx`. The shells are server components in `shared/shell`; only the parts that need the address or an event are client components, and they get their texts as props.
- `AppShell` stays although `TopNav` alone is 38 kB lighter: the skip link, the landmark of the main content and the drawer on phones come from it, and would have to be written and tested here.
- **The name in the top bar is a `Link` and not `TopNavHeading`.** That component imports a popover and a menu, also when it has no menu, which is about 36 kB on every page.
- The parts of the home page, measured in review, in kB after gzip: Next.js 74.0, `react-dom` 65.7, Astryx's theme 36.2, motion 31.8, utilities 25.9, `Layer` 23.7, hooks 18.3, `Layout` 7.3, `Tooltip` 6.8, `AppShell` 6.0, `TopNav` 5.4. About 27 kB of it is code that only the other areas need and that the bundler puts into shared files.
- Rejected for now: a lighter shell from `LayoutHeader`, an `HStack` as navigation, and links. The page would have 298.9 kB, but no drawer on phones, and nobody has tested its accessibility. **Look at it again when the storefront gets real content.**
- Rejected: another `minChunkSize` for the bundler. 1000 gives 367.9 kB in 59 scripts and 10000 gives 379.0 kB, against 369.2 kB without it at that time.
- Two candidates for `astryx gap-report`: a popover in `TopNavHeading` that loads when there is a menu, and a tooltip in `Link` that loads when there is one (DEC-42).
- The footer of the storefront comes after `AppShell` and not in it. `AppShell` puts all of its content into the landmark `main`, and a footer in there is not a landmark of the page. So the page is as high as the window here, and `AppShell` only fills it.
- The portal has the variant `surface`, as the storefront. With both a top bar and a side bar, the default variant changes the box around the page when React starts on a phone, and the page is painted again (DEC-56). It also makes the two areas for customers look alike. Operations and back office keep the default.
- The command palette is loaded when it is opened first. The links to other areas and languages are not loaded ahead (DEC-54).
- The budgets, about 2.5% above the measured size. With the 5% of DEC-37, the command palette could move into the first load (18.5 kB) without a word from the gate. Portal, operations and back office share one, because they share a shell.

  | JavaScript | English | Limit | Arabic | Limit |
  |---|---|---|---|---|
  | Storefront, home page | 332.3 kB | 341 kB (was 264) | 344.9 kB | 354 kB (was 282) |
  | Portal, operations, back office | 394.0 kB | 404 kB | 406.7 kB | 417 kB |

  The pages for unknown paths have the limits 340 and 404 kB, without the catalogue of Astryx for Arabic. The limits for CSS and fonts have not changed. `/_not-found` goes from 145 to 204 kB, because Next.js gives it the scripts of `global-error.tsx`; the proxy lets nobody get to that page.
- The colour mode and the language are in the footer of the storefront and in the side bar elsewhere, in the drawer on phones.

**Consequences.**

- The home page loads 76 kB more than before. The lower limits were for a page without any navigation.
- A page in a shell renders only its content: the shell has the landmark `main`, the padding and the width.
- The pages set `viewport-fit=cover`, and `AppShell` keeps clear of the notch.

**Evidence.**

- `tooling/check-budgets.ts`, `apps/web/e2e/shells.spec.ts`: landmarks, title, marked page, unknown pages, keyboard, drawer, and no overflow at 360, 768 and 1280 px, for every shell on both tenants and in both languages.

### DEC-53 — One definition of the navigation

**Date.** 2026-12-25

**Context.** A side bar, a top bar, the breadcrumbs and the command palette all show the same pages. Most areas of doc 02 do not exist yet.

**Decision.**

- `shared/shell/areas.ts` is the one list, by area. Its entries are pages from the route helper (rule A10). The type of a page follows from the object `routes`, so it cannot get a page of its own, and unit tests compare `routes` with the folders of `app`, in both directions, and every item with them too. So no item can lead to a page that does not exist.
- **What is not released is not shown.** A disabled item, or one with "soon", promises something, is a stop for the keyboard and a text to translate, and has to be removed later. Doc 06 has the plan.
- The storefront does not link to the staff areas. They link to each other and to the storefront. Until there is a sign-in, everyone who knows the address can open them; they contain nothing yet.
- The marked item comes from `usePathname`. While Next.js prerenders, that is the rewritten path with the tenant; `usePagePath` takes the tenant and the locale off, so that the server and the browser render the same.
- **No `<Suspense>` around the navigation.** On a page of this size React sends what is in one after the rest of the HTML, so the navigation was painted without its marked item first and changed before any script ran. The flash test found it. The price: a page with a param that the build does not know, such as `orders/[id]`, needs `export const instant = false`, as the pages for unknown paths have, or the build fails.
- After a navigation the focus goes to the heading of the page (rule I5), except after a change of the query. From the drawer on phones it goes there when the drawer has closed: until then nothing behind it can have the focus, and then Astryx gives it to the button that opened it. The heading is found as the `h1` in `main`, so a page with `PageHeader` needs nothing for this.

**Evidence.**

- `apps/web/src/shared/lib/routes.test.ts`, `apps/web/src/shared/shell/areas.test.ts`, `apps/web/e2e/shells.spec.ts`, `apps/web/e2e/color-mode.spec.ts`.

### DEC-54 — Links that leave the shell are not loaded ahead

**Date.** 2026-12-25

**Context.** Next.js loads the page behind a link as soon as the link is visible. For the other language that was 18 kB on every English page of Sahra, among it the Arabic stylesheet, which React adds to the English page at once (DEC-41). With it, the CSS of that page would be about 74.2 kB, over the limit of 70 kB. For another area it is about 39 kB of scripts and 7 to 12 kB of data. The size budgets see none of this.

**Decision.**

- The language switch and every link to another area use `LinkOnDemand`, which is Next.js's link with `prefetch={false}`. Links within an area keep the default.
- No exception for prefetched stylesheets is needed. The size budget is not quite all that a page loads: it adds up the scripts in the HTML, and a component from `next/dynamic` that is shown at once is not among them. An end-to-end test therefore counts the scripts that a browser gets on the five pages of DEC-56 without any action, after gzip, and allows 2 kB more than the budget. Today both numbers are the same.
- The price is the first click. On a local production build the switch to Arabic took 410 to 435 ms. A change of the language is rare, and it replaces the whole document either way.
- The language switch keeps the path and the query. The HTML has the link without the query, because a prerendered page cannot know it; the browser adds it. A query is written in its normal form, so `%20` becomes `+`.
- **The language switch drops the part after `#`.** Next.js changes it without an event that a component could follow, so the link would be wrong at times. No page has such an address yet.

**Evidence.**

- `apps/web/e2e/shells.spec.ts` records the network of three pages with the links in view: no request for another language, another area or another stylesheet. It fails with the default of Next.js.
- `apps/web/e2e/first-load.spec.ts`. With a command palette from `next/dynamic` on the home page, the budgets pass and this test fails.

### DEC-55 — Error pages

**Date.** 2026-12-25

**Context.** An error must keep as much of the page as possible, in the language of the visitor, and show nothing of its cause. An `error.tsx` is a client component that gets only the error from Next.js, and it does not catch an error of the `layout.tsx` next to it.

**Decision.**

- Each area has an `error.tsx` inside its shell. The shell leaves the texts of this one screen in a context, so no catalogue reaches the browser (DEC-39).
- Each area has a `not-found.tsx` and a page for unknown paths, so a 404 stays in the shell too. Its title comes from that page, because Next.js ignores the metadata of `not-found.tsx`.
- An error of a shell or of the root layout ends in `global-error.tsx`. An `error.tsx` next to the root layout would need the texts from a provider in it. This page replaces the document, so there may be no stylesheet and no texts from the server. It has a few texts of its own in both languages, in `shared/i18n/messages/global-error.ts`, the one file of the catalogues that client code may import. dependency-cruiser allows it for `global-error.tsx` only. It takes the language from the address.
- The only thing shown of an error is `correlationId`, when it is a text: the API gives one in its problem details. The message, the stack and Next.js's `digest` are not shown.
- **A `correlationId` is there only for an error in the browser.** Of an error in a server component, a production build sends nothing but the `digest`. When the real server exists (M8), it must log the `digest` together with the correlation id, or nobody can find the cause.
- Both error pages give the error to `reportError` in `shared/reporting`, the port of DEC-32. Its adapter does nothing yet.
- `global-error.tsx` has no stylesheet, so it is a plain light page, also for a tenant with a dark theme. Accepted, as the last resort.
- Titles are `<page> · <tenant>`. The portal, operations and back office are `noindex, nofollow`.

**Consequences.**

- `global-error.tsx` adds about 11.6 kB to every page, because Next.js loads it with the framework.

**Evidence.**

- `apps/web/src/shared/shell/area-error.test.tsx`, `apps/web/src/shared/shell/correlation-id.test.ts`, `apps/web/src/shared/shell/areas.test.ts` (each area has the files), `apps/web/e2e/shells.spec.ts` (404 pages). `apps/web/e2e/errors.spec.ts`, in the production build, for each tenant and language: an error of a page and one of a shell, the language and direction, that nothing of the message is shown, and the button. The test makes the browser refuse one text while React writes it, so the app has no way to fail on purpose. An error in a server component is not covered.

### DEC-56 — The Lighthouse gate

**Date.** 2026-12-26

**Context.** Rule P1 asks for a largest contentful paint (LCP) within 2.5 seconds on a mid-range phone. DEC-33 asks for a gate with fixed thresholds.

**Decision.**

- **Lighthouse has a command, `pnpm lighthouse`, and a job in CI of its own.** In `pnpm check` it made CI take 8 minutes instead of 3. The two jobs `Gates` and `Lighthouse` run at the same time, and a third one, `Check`, fails unless both have succeeded. `Check` is the name that the protection of `main` asks for, so no setting of the repository has to change. A merge needs both commands.
- Lighthouse itself, with the Chromium that Playwright installs, on `next start`. Five pages: the home page of both tenants in each language, operations in English and the portal in Arabic. The phone, the network and the processor are Lighthouse's defaults for mobile, written out in `tooling/lib/lighthouse.ts`, so that a new version of Lighthouse cannot change them unnoticed.
- **Three runs, and the median counts.** One bad run changes nothing, two do. A page is never measured again because it failed, and a value that is missing in one run is a failure. What the report says about a weak score is from the run in the middle.
- **The slow network and processor are applied to the browser (`devtools`), not calculated afterwards (`simulate`).** The calculated numbers are worse: LCP 4.4 s for a page with the shell of the storefront, and 3.7 s for the old home page without any shell. The simulation counts scripts that do not hold back the first paint. A report of PageSpeed Insights shows the calculated ones, so it will look worse than this gate.
- The limits are in `tooling/lib/lighthouse.ts` and again in `tooling/lib/gate-settings.ts`, so a looser one fails `repository`. So do other jobs in CI, and other options for Lighthouse in the script.

  | | Scores at least | LCP | Blocking time | Layout shift |
  |---|---|---|---|---|
  | Public pages | performance 0.9, others 1 | 2.5 s | 300 ms | 0.1 |
  | Other pages | performance 0.85, others 1, no search score | 2.5 s | 300 ms | 0.1 |

- **The gate reports how fast the machine was, and does not judge it.** For each page and run it prints the model of the processor and the number of logical processors, Lighthouse's own benchmark (`benchmarkIndex`), the slowdown, the work of the main thread and the longest task: for a person in the summary, and as one line of JSON for each run, which starts with `lighthouse-run`. The machine is printed at the start and each page when it is done, so an error on a later page does not lose them. In CI the lines appear only when the task ends, because turbo holds them back until then, so a job that is killed can still show nothing. The slowdown of 4 is relative to the machine, and those of GitHub are not equally fast, so the same page gets another blocking time on another machine. Without these numbers a log does not show whether the page or the machine was slow.
- **The gate waits for the browser and cleans up after an error.** Chromium can write the file with its port after it has started, so the gate looks for it for up to 30 seconds, which is one of the fixed settings, or until the browser has ended. That is before the first measurement, and no run is repeated. In the experiment below a copy of the old start failed in this way in 2 of 4 jobs, and with the wait 2 of 40 jobs needed it. Before that, Playwright itself waits up to 180 seconds for the browser to say that it listens, so a broken start can take about 210 seconds. After an error in the gate the server is stopped, the browser is closed and its profile is removed, because a server that is left over keeps the output open and the job does not end. If the clean-up fails too, both errors are reported.
- **What it does not clean up,** as seen with real processes. A SIGINT to the process of the gate alone leaves `next-server` running, as it did before, and any SIGINT leaves the folder of the profile. A kill, for example by a time limit in CI, runs no clean-up at all. A browser that is frozen holds the gate until the time limit of the job. Doc 06 has both as follow-ups.
- **No page has limits of its own.** The first runs in CI failed for Sahra, with an LCP of 6.7 to 7.7 s. That was a defect of this project and not of the limits, with two causes. The provider of the colour mode made React render the page again (DEC-20), and the default variant of `AppShell` did so in the portal on phones (DEC-52). If a page cannot meet a limit one day, the only way is an exception with a name: the page, the value, the reason and a date after which it fails. It must also fail when it is no longer needed, and a person decides on it.
- **The fonts are not preloaded.** Their late arrival does not move the LCP, and shifts the layout by about 0.01. A preload of three to seven files would compete with the stylesheets, which do hold back the first paint.

**Rejected: a slowdown that fits the machine.** Tried on 2026-12-26 with the pages of `main` and the three of PR #7 (two lists of locations and the form for a new one).

- **The question.** Can the gate measure the speed of the runner first and choose the slowdown from it (4 × benchmark of the runner / benchmark of a reference), so that a page gets the same blocking time on every runner?
- **The criterion, set before the measurement:** with at least 4 slow runners in the sample, no trend of the blocking time with the speed of the runner remains, and the error that the runner causes is at most 5 %.
- **The sample.** 32 jobs in CI (run 51977483588), each with 14 runs on every page, some at fixed slowdowns and some calibrated. "Slowness" is the main-thread work of the eight pages at the fixed 4, relative to the fastest runner. Nothing lies between 1.25 and 1.38, and the 14 runners above are called slow. That cut was chosen after seeing the data.

  | Processor | Jobs | Slowness | `benchmarkIndex` | Blocking time of the English list, fixed 4 | The same, calibrated by the index |
  |---|---|---|---|---|---|
  | AMD EPYC 9V45 | 5 | 1.00 to 1.16 | 3886 to 4263 | 154 ms | 372 ms |
  | Intel Xeon 6975P-C | 6 | 1.06 to 1.15 | 3392 to 3592 | 169 ms | 275 ms |
  | Intel Xeon 6973P-C | 1 | 1.25 | 3220 | 261 ms | 302 ms |
  | AMD EPYC 9V74 | 9 | 1.20 to 1.47 | 2383 to 3098 | 294 ms | 274 ms |
  | Intel Xeon 8573C | 2 | 1.38 to 1.42 | 2735 to 2805 | 363 ms | 292 ms |
  | AMD EPYC 7763 | 9 | 1.42 to 1.62 | 2520 to 2540 | 451 ms | 301 ms |

- **The result: the criterion is not met.** Calibrated by the index, with 3000 as the reference, no trend is measurable on a page of the app: t is between −0.3 and −1.5, with a standard error of 1.4 to 2.7 % for each 10 % of slowness, on runners from 1.0 to 1.6. Both static pages kept a clear one, of +5.1 and +6.1 % for each 10 % (t = 3.7 and 5.9). And the error is two to four times what was allowed. The last column is without the noise of the runs, with an interval of 95 %.

  | Page | Spread at the fixed 4 | Spread, calibrated | Of it caused by the runner |
  |---|---|---|---|
  | `northlight/en` | 39 % | 13.4 % | 11.9 % (6 to 16) |
  | `sahra/en` | 45 % | 18.5 % | 17.5 % (9 to 23) |
  | `sahra/ar` | 48 % | 22.2 % | 21.2 % (12 to 27) |
  | `northlight/en/ops` | 36 % | 11.6 % | 10.2 % (7 to 13) |
  | `sahra/ar/account` | 35 % | 11.2 % | 10.1 % (5 to 13) |
  | `northlight/en/admin/locations` | 42 % | 16.3 % | 15.4 % (8 to 22) |
  | `sahra/ar/admin/locations` | 41 % | 20.8 % | 20.2 % (12 to 25) |
  | `northlight/en/admin/locations/new` | 35 % | 12.6 % | 11.4 % (6 to 15) |

  The index makes the EPYC 9V45 look faster than it is for a page and the Xeon 6975P-C slower. Two of the EPYC 9V74 had the usual index and were still 1.39 and 1.46 slow. And 10 % more slowness is 23 to 31 % more blocking time, so a small error in the speed becomes a large one in the result.

  The size of the error depends on one processor. Without the five jobs on the EPYC 9V45, the part caused by the runner falls from 10 to 21 % to 7.4 to 13.6 %. That is still above 5 % on every page, so the result is the same.
- **Other ways to measure the speed.** None met the criterion either. The numbers are the mean spread of the eight pages, derived from curves through the 14 runs of each page and runner. Their noise is about 3 %, less than the 5 % of a median of three. The columns are three ways to get from the measured speed to the slowdown, and only numbers in the same column compare the signals:
  - *In proportion:* a runner that is 10 % faster gets a slowdown that is 10 % higher.
  - *Fitted:* the same with an exponent, which is fitted to the other 31 runners.
  - *Set directly:* the slowdown at which the benchmark page itself reaches a fixed blocking time.

  | Slowdown from | In proportion | Fitted | Set directly |
  |---|---|---|---|
  | A fixed piece of work in the page | 27 %, and a trend remains | 15.4 % | |
  | The index | 16 % | 14.3 % | |
  | The compile time of Next.js | 16 % | 16.6 % | |
  | The model of the processor, from a table of the other runners | | 16 % | |
  | A static page with fixed work, measured by Lighthouse | | 13 % | 23.5 to 25.9 %, and a trend remains |
  | One real page, measured by Lighthouse | | 9 to 15 %, depending on the page | English list at 300 ms: 6.6 %, or 7.6 % without that page itself. Operations at 135 ms: 8.3 %, or 9.4 % |
  | Two real pages together (account, form for a new location) | | 8.4 % | |

  For comparison, the fixed 4 has 39 %, and the best single slowdown for each runner, known only afterwards, 6 %. About 5 % of that 6 % is real and not noise: 3.2 to 6.6 % for each page, and more than 5 % on five of the eight. **So the criterion of 5 % was near the limit of what any single slowdown for each runner can reach.** The best variants, which are these two pages set directly and the two real pages together, were found among about 30 on these same 32 runners, so a new sample will probably show them worse.
- **The proof of the gate would have failed.** Of two static pages, one with 270 ms and one with 330 ms on average, the first should be green and the second red everywhere. Calibrated by the index, the first was red in 11 of 32 jobs and the second green in 7, again from the curves. And the measured runs of the three pages of PR #7 were red in 18 of 32 jobs, against 15 at the fixed 4.
- **Also rejected: three runners, of which the fastest counts.** 14 of 32 runners were slow, so all three would be slow in 8 % of the cases, and the pages of PR #7 would still be red in 12 %. Worse, the newest processor always wins. The English list has 154 ms on it and 294 ms on an EPYC 9V74, so the gate would become looser each time GitHub renews its machines, and nothing would say so. The median of three calibrated runners has a spread of 7 to 14 %.
- **What stays true of the fixed 4:** it is strictest on the slowest runners. The five pages of `main` were red in none of the 32 jobs, with at worst 251 of 300 ms (`sahra/ar/account`). A page that is red on some runners only has too little margin, and gets lighter. From the curves, the three of PR #7 need 20 to 23 % less work to be green on all 32. That is not tested.
- **Two leads are open** (doc 06). One fixed machine would remove the question. A frozen copy of a real page as the benchmark was the best of the variants above, with a large difference between pages, so it needs a new sample before anything is built on it.
- **Two earlier estimates, from the logs of 14 jobs, are different in this sample.** About a quarter of the runners seemed to be slow. Here it is 14 of 32, or 44 %, which is within chance, and the mix over time is unknown. The compile time of Next.js seemed to explain 90 to 97 % of the differences in blocking time. Here it is 81 to 86 %.
- **Not determined:** whether the mix of runners changes with the day or the hour, because all jobs ran within 89 minutes; why runners with the same processor and index differ (other load on the same machine is a guess); and anything about the two processors with one and two jobs. The raw data are not in the repository, which has no place for them.

**Consequences.**

- Interaction to next paint, the third number of P1, cannot be measured without a visitor. The blocking time stands in for it. Nothing is measured on a real phone.
- The blocking time follows the load and the speed of the machine. CI is the reference, but its machines differ too: the home page of Northlight had between 29 and 145 ms in 32 jobs with the same code. So the same commit can be green on one runner and red on another if a page is close to the limit.
- The side bar becomes a drawer on a phone when React starts, which shifts the layout by 0.058.

**Evidence.**

- `tooling/lib/lighthouse.test.ts`, `tooling/lib/host-speed.test.ts`, `tooling/lib/lighthouse-browser.test.ts`, `tooling/lib/gate-settings.test.ts`, `tooling/scripts.test.ts`.
- That a red `Lighthouse` and a red `Gates` each make `Check` red was tried in PR #8, in the runs 51874320820 and 51873629805.
- Measured in CI on 2026-12-26, run 51873629805, medians of three:

  | Page | Performance | LCP | Blocking time | Layout shift |
  |---|---|---|---|---|
  | `northlight/en` | 0.99 | 1.79 s | 46 ms | 0.002 |
  | `sahra/en` | 0.99 | 1.78 s | 51 ms | 0.002 |
  | `sahra/ar` | 0.99 | 1.80 s | 42 ms | 0.027 |
  | `northlight/en/ops` | 0.94 | 1.77 s | 85 ms | 0.058 |
  | `sahra/ar/account` | 0.98 | 1.81 s | 72 ms | 0.005 |

  Accessibility, best practices and, for the public pages, SEO are 1 everywhere.

## 6. Spike results (M0)

Two spikes ran on 2026-12-25 on macOS with Node 24.15.0 and headless Chromium. The core spike was then verified by an independent re-run; where the report and the verification disagree, the verification is used.

| Experiment | Verdict | Evidence |
|---|---|---|
| Astryx baseline: prebuilt CSS, `init --all`, templates | Works with caveat | `spike/m0-core`: `spikes/core/REPORT.md`, E1 |
| StyleX with `withStylex` as documented | Fails: not in a published release | `spike/m0-core`: `spikes/core/REPORT.md`, E2; `spike/m0-core`: `spikes/core/VERIFICATION.md`, V2 |
| StyleX with the project's own loader | Works in the corrected form | `spike/m0-core`: `spikes/core/VERIFICATION.md`, V2 and R1 |
| StyleX with `babel.config.js` | Works; fallback | `spike/m0-core`: `spikes/core/REPORT.md`, E2; `spike/m0-core`: `spikes/core/VERIFICATION.md`, V2 |
| StyleX in a workspace package | Works once the PostCSS `include` lists it | `spike/m0-core`: `spikes/core/VERIFICATION.md`, F3 |
| React Compiler | Works with caveat | `spike/m0-core`: `spikes/core/REPORT.md`, E3; `spike/m0-core`: `spikes/core/VERIFICATION.md`, V3 |
| Cache Components, Partial Prefetching, typed routes | Works with caveat | `spike/m0-core`: `spikes/core/REPORT.md`, E4; `spike/m0-core`: `spikes/core/VERIFICATION.md`, V4 |
| Theme mode without a flash | Works with the pre-paint script and a layout effect | `spike/m0-core`: `spikes/core/VERIFICATION.md`, F1 |
| Tenant accent without a flash | Works with a hashed stylesheet | `spike/m0-core`: `spikes/core/VERIFICATION.md`, F2 |
| next-intl, Arabic, right-to-left | Works with caveat | `spike/m0-core`: `spikes/core/REPORT.md`, E6; `spike/m0-core`: `spikes/core/VERIFICATION.md`, V5 |
| Astryx doctor as a gate | Works only behind a gate script | `spike/m0-core`: `spikes/core/REPORT.md`, E7; `spike/m0-core`: `spikes/core/VERIFICATION.md`, V6 and R3 |
| Bundle baselines | Measured | `spike/m0-core`: `spikes/core/REPORT.md`, E8; `spike/m0-core`: `spikes/core/VERIFICATION.md`, V7 |
| `packages/ui` as an Astryx integration | Works with caveat | `spike/m0-infra`: `spikes/infra/REPORT.md`, B1 |
| Mock API: service worker | Works with caveat | `spike/m0-infra`: `spikes/infra/REPORT.md`, B2 |
| Mock API: `msw/node` | Works | `spike/m0-infra`: `spikes/infra/REPORT.md`, B2 |
| Mock API: Route Handler | Works with caveat | `spike/m0-infra`: `spikes/infra/REPORT.md`, B2 |
| TanStack Query, nuqs, TanStack Form | Works with caveat | `spike/m0-infra`: `spikes/infra/REPORT.md`, B3 |
| Boundaries with dependency-cruiser | Works | `spike/m0-infra`: `spikes/infra/REPORT.md`, B4 |
| Lint with Biome, dead code with knip | Works with caveat; gaps found later, findings (a), (e) and (f) | `spike/m0-infra`: `spikes/infra/REPORT.md`, B4 |
| Vitest unit and Browser Mode | Works with caveat | `spike/m0-infra`: `spikes/infra/REPORT.md`, B5 |
| Turborepo and strict TypeScript | Works with caveat | `spike/m0-infra`: `spikes/infra/REPORT.md`, B6 |

### Independent verification of the infrastructure spike, 2026-12-25

This check has no file of its own; this list is its record. Every claim that was re-run reproduced: the cold pipeline finished 13 of 13 tasks, and five independently chosen architecture violations each failed the right tool:

- dependency-cruiser failed a feature importing another feature's internals, a type-only import from `shared` to `features`, an import of `react` in `domain`, and a cycle;
- Biome failed a package-root import of `@astryxdesign/core`.

It found these gaps:

| # | Gap | Addressed by |
|---|---|---|
| a | A relative import from `shared/lib` bypassed the API client import ban | DEC-24 |
| b | Two browser tabs writing the mock store overwrite each other, because each writes a whole snapshot | DEC-23 |
| c | The mock Route Handler shipped in builds that use the service worker, and accepted an unauthenticated POST | DEC-23, rule D6 |
| d | There was no handling when the service worker cannot register, and the failed start promise was cached | DEC-23 |
| e | Biome rules did not cover `packages/ui` | DEC-24 |
| f | Hex and px values inside `stylex.create` passed lint | DEC-22, rule U4 |
| g | Root and package Vitest configurations must share one coverage threshold | DEC-24 |
| h | Turborepo in a git worktree wrote its cache into the main checkout unless `cacheDir` is set | DEC-27 |
| i | Nothing was run on Linux | The CI run of M0 PR 1, on Ubuntu 24.04 |

### Not yet verified

- Anything on Vercel or behind a CDN: preview builds, caching, the service worker, and tenant resolution on preview deployments. That Vercel's CDN keeps the stylesheet of a tenant because of `s-maxage` is known from its docs only.
- An app bound to a loopback address (DEC-34) on Linux, to one other than `127.0.0.1` and `::1`, or as a standalone build with `HOSTNAME=127.0.0.1`, and a real nginx in front of the app.
- Demo-link override: a way for a link to select a tenant on a host that is not in the host map. Not built (DEC-34).
- Safari and Firefox; every browser check used headless Chromium. That includes the flash tests and the pictures (DEC-49).
- How a page looks on a real phone or tablet, and at a device pixel ratio other than 1. The pictures use a desktop browser that acts as one.
- How the components of `packages/ui` look with Arabic texts of their own, in the brand theme and in the five presets that no picture shows. Their templates are in English, also in the right-to-left pictures.
- A tenant that is not in the seed data, and so is not known when the app is built.
- Two builds that run side by side, as during a rollout. That HTML with an old stylesheet name still gets its styles is tested with one build.
- How long Safari keeps the cookie of the colour mode. It may limit cookies that a script writes to about seven days.
- A Content-Security-Policy that blocks (DEC-30), and any policy together with MSW. The Report-Only policy is tested on the home page of every area and its 404 page.
- Interaction to next paint, and the loading times of a real phone. Lighthouse slows down a fast computer (DEC-56).
- What Next.js shows in a browser after an error in a server component. The end-to-end tests cover errors in the browser (DEC-55).
- next-intl translations inside `'use cache'`.
- Playwright 1.66 with Browser Mode; the project pins 1.65.2.
- Service workers in private windows, or over plain HTTP on a LAN address.
- What a CDN does with a 404 that has no `Cache-Control`.
- The Arabic copy: no native speaker has read it. That has to happen before a real tenant uses it.
- A screen reader, in either language.
- Texts that are longer than the English ones, which a pseudo-locale would show. The pictures do not show cut-off text either, unless the text of today is too long.
- Latency and failure injection, and `409` version conflicts, in the mock API.

## 7. What was verified by reading, and how

This section covers what was read before the spikes. What was run is in section 6.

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
- Everything above is from source and docs. The CLI was first run in the M0 spikes (section 6).

### Next.js and libraries (official docs, read 2026-12-25 in a separate research pass; links in section 9)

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

Not confirmed by any doc, and since shown to work in the spikes: `next/font` beside a Babel config under Turbopack; MSW 3 under Turbopack; React Compiler with the StyleX loader. Neither spike reports on next-intl translations inside `'use cache'`, so that stays unverified.

One inconsistency to be aware of: the research pass read Astryx's README at a `facebook/astryx` URL and reported two READMEs disagreeing about the source-build setup. The `meta/astryx` repository was read directly; since the project does not use the source build, this does not affect the plan.

### Rental domain (separate research pass; vendor help centres and rental houses' published terms)

Read directly: Booqable, Flex, Lensrentals, Rule, AbelCine, Procam, ShareGrid, Vistek, HSE. Current RMS and Rentman help pages blocked direct access, so claims from them rest on search excerpts. Items the research could not confirm are listed in doc 02 section 9.

## 8. Risks

| Risk | Likelihood | Effect | Mitigation |
|---|---|---|---|
| Astryx is beta and releases often; APIs may change | High | Rework on upgrade | Exact pins, upgrade at the start of every milestone and only then (DEC-31), `astryx upgrade` codemods, visual baselines to catch regressions |
| The project's StyleX loader breaks on a Next.js or StyleX upgrade (it depends on Turbopack's rule syntax and on StyleX option names) | Medium | Blocked upgrade or missing styles | Both setups passed the spike, so the fallback is the one Astryx's example uses; production-build style test; replaced by `withStylex` once released (DEC-19) |
| The MSW service worker cannot register, or behaves differently on a hosted preview | Medium | Demo without data | Worked locally in development and production builds; handlers are plain `Request → Response` functions; recoverable error state with retry; a build can select the Route Handler host instead (DEC-23) |
| Availability timeline is a large custom component | High | Schedule | Design spike in M1; built on Astryx virtualisation hooks; isolated in `packages/ui` |
| The mock drifts from what a real server will do | Medium | Rework in M8 | Rule D6, contract tests, logic shared through `domain` |
| Domain details are wrong for real houses | Medium | Product fit | Policies are configuration, not code; validate with a practitioner before M8 |
| Strict rules slow early delivery | Certain | Slower M0–M2 | Accepted: the reference slice makes later milestones faster and consistent |
| Cache Components constraints surprise feature work | Medium | Blocking-route errors | Patterns fixed in the M0 reference slice; data fetching is client-side in this phase |
| An Astryx change to `Theme` brings the theme-mode flash back | Medium | Visible flash on every page | Flash regression test (DEC-20) |
| A strict Content-Security-Policy needs dynamic rendering | High | Slower pages or a weaker policy | Report-Only policy now; decision before M7 (DEC-30) |

## 9. Sources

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
