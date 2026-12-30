# 05 — Engineering rules

These rules are binding for people and agents alike. "MUST" and "NEVER" rules are enforced by tooling wherever a tool can check them; the last column of each table says how. The rule tables give the intended enforcement; section 11 gives today's actual state. A rule changes only through a recorded decision in doc 07.

## 1. TypeScript

| # | Rule | Enforced by |
|---|---|---|
| T1 | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` are on in every package. | shared tsconfig |
| T2 | NEVER use `any`, non-null `!`, `@ts-ignore`, or `as` casts outside a parsing boundary. `@ts-expect-error` needs a comment with the reason. | linter, suppression check |
| T3 | No `enum`. Use `as const` objects with a derived union type. | linter |
| T4 | Entity ids are branded types (`OrderId`, `AssetId`); a plain `string` is not accepted where an id is expected. | types |
| T5 | Data crossing a boundary (network, storage, URL, form submit) is parsed with a Zod schema from `packages/contracts`. Types are inferred from schemas, never written twice. | review, contract tests |
| T6 | Every `switch` over a union names each case; a `default` does not stand in for a missing one. | linter |
| T7 | Money is `{amount: integer minor units, currency}`. NEVER a float. All arithmetic goes through the money helpers in `packages/domain`. | types, lint rule on arithmetic with `.amount` |
| T8 | Dates on the wire are ISO-8601 UTC strings. Rental periods are half-open `[start, end)`. Display always converts to the tenant's time zone through one formatter. | review |
| T9 | NEVER suppress a lint rule inline with `biome-ignore`. A TypeScript suppression without a reason fails the build. An unavoidable lint exception is made in the Biome configuration with a linked decision (DEC-24). | suppression check in CI |

## 2. Architecture boundaries

| # | Rule | Enforced by |
|---|---|---|
| A1 | Dependency direction is one way: `app` → `features` → `shared` → workspace packages. Nothing imports upward, and there is no other layer: a file elsewhere in the repository cannot connect them (DEC-33). | boundaries check in CI |
| A2 | A feature is imported only through its `index.ts`. Deep imports into another feature are forbidden. | boundaries check |
| A3 | A feature NEVER imports another feature. Screens that combine features are composed in `app/` or in a named composition under `shared/compositions`. | boundaries check |
| A4 | `packages/domain` and `packages/contracts` have no React, no DOM, no Next.js, no fetch. They must run unchanged on a server. | package dependency lint |
| A5 | Business rules (pricing, availability, status transitions, permission checks) live in `packages/domain` only. Components and API handlers call them; they never re-implement them. | review |
| A6 | Files in `app/` contain routing only: layouts, pages, loading and error boundaries, metadata. No business logic, no data shaping. | review |
| A7 | Components are Server Components by default. `'use client'` is added at the lowest component that needs it, never on a layout to make an error go away. | review |
| A8 | No barrel files except a feature's public `index.ts`. | linter |
| A9 | No circular dependencies, no unused exports, no unused dependencies. | dependency checks in CI |
| A10 | Internal links are built with the project's route helper, `shared/lib/routes.ts`, the single typed source of paths. NEVER pass a hand-written path to a `Link`: Astryx's `Link` accepts any string, so `typedRoutes` does not catch a wrong one (DEC-26). | types, review |

## 3. Astryx and UI

| # | Rule | Enforced by |
|---|---|---|
| U1 | Every page starts from `astryx build` and a template. Building a page from scratch needs a reason in the PR. | PR checklist |
| U2 | Read `astryx component <Name>` before using a component. NEVER guess props. | review |
| U3 | NEVER use a raw `<div>`, `<span>`, `<button>`, `<input>`, `<a>` or `<table>` where an Astryx component exists. Layout uses `Stack`, `HStack`, `VStack`, `Grid`, `Layout`, `Section`, `Center`. The same holds for every element with an Astryx equivalent; section 11 lists the elements that stay allowed (DEC-33). | linter, doctor gate (DEC-22) |
| U4 | NEVER hardcode colours, spacing, radii, shadows, font sizes or durations. Use component props first, then design tokens. Doctor does not detect literals, so lint enforces this, inside `stylex.create` and in `packages/ui` too (DEC-22). Raw values have one place: the source of the brand theme, `themes/gaffyard/gaffyardTheme.ts`, where `defineTheme` turns them into tokens. | lint rule on hex/px literals |
| U5 | NEVER use `style={{}}`, imported `.css` files, CSS modules or Tailwind. Custom styles are StyleX `stylex.create` in the component file, using tokens. Single exception: one `globals.css` in the app that only imports Astryx's core stylesheets and the `fonts.css` of the stock themes and holds the StyleX directive, plus CSS that Astryx generates: the committed output of `astryx theme build` and the stylesheet of a tenant. App code NEVER imports `astryx-themes.ts`, which loads the CSS of every theme (DEC-18, DEC-36). | linter, doctor gate |
| U6 | Changing how a kind of component looks everywhere is a theme change. NEVER wrap an Astryx component just to restyle it. | review |
| U7 | Import from per-component entries (`@astryxdesign/core/Button`). NEVER from the package root. | lint restricted import |
| U8 | Product components live in `packages/ui`, each with a `.doc.mjs` so the CLI documents it. A component used in two features moves there. | integration check |
| U9 | Swizzling (ejecting) an Astryx component requires a decision record: why the theme and composition were not enough, and who owns the upgrade cost. | doc 07 |
| U10 | A missing or faulty capability of Astryx, or of any other library, is written down as a finding before any workaround is built, and the workaround names it in a comment or a decision. A report to the library's maintainers is sent only after the finding has been validated and the owner has agreed. | PR checklist |
| U11 | Every screen implements all five states: loading (`Skeleton`), empty (`EmptyState`), error (`Banner` or error boundary with retry), partial / stale, and success. | PR checklist, tests |
| U12 | Every screen works at 360 px, 768 px and 1280 px wide, in light and dark mode, and in left-to-right and right-to-left. The responsive behaviour of each region is written as a comment contract next to the layout (Astryx's responsive guidance). | visual tests |
| U13 | Icons come only from the theme's icon set through `Icon`. No inline SVG in feature code. | doctor gate |
| U14 | StyleX is imported only as `import * as stylex from '@stylexjs/stylex'`. A renamed or named import would bypass the checks (DEC-22). | lint rule |
| U15 | StyleX options are defined once, shared by the loader and the PostCSS plugin, with `classNamePrefix: 'gy'` and `debug: false`. NEVER use StyleX's default prefix: Astryx's prebuilt classes use it, and a collision silently restyles components (DEC-19). | review of the loader options file (`debug`, prefix); production-build style test (missing CSS, layer order, prefix) |
| U16 | NEVER start a `defineVars` key with `--`. Such a key is used as written and can override an Astryx token (DEC-21). | lint rule |

## 4. Data and state

| # | Rule | Enforced by |
|---|---|---|
| D1 | Server state lives only in TanStack Query. NEVER copy query data into `useState` or a store. | review |
| D2 | Queries and mutations are defined once per feature as option factories in `features/<name>/api`. Components never call `fetch` or build query keys by hand. Only `shared/api/api-client.ts` calls `fetch`. | linter (`fetch`); dependency-cruiser on resolved paths (API client, DEC-24) |
| D3 | Every mutation declares what it invalidates. Optimistic updates include rollback. | review, tests |
| D4 | Filter, sort, pagination, selected tab and selected dates live in the URL with typed parsers, so every view is linkable and survives reload. | review |
| D5 | Global client state is limited to: the gear list (cart), UI preferences, and the command palette. Adding a store needs a decision record. | doc 07 |
| D6 | The mock API enforces the same validation, permissions, status transitions and error responses a real server would. The UI is never built against a mock that is more forgiving than production. | contract tests |
| D7 | Every list endpoint is paginated, filterable and sortable on the server side of the contract. NEVER fetch everything and filter in the browser. | contract review |
| D8 | Errors are typed. The API client turns problem-details responses into `ApiError` with a stable `code`; UI branches on `code`, never on message text. | types |
| D9 | Mutations that create money movements or change stock carry an idempotency key. | contract |

## 5. Forms

| # | Rule | Enforced by |
|---|---|---|
| F1 | One form library and one schema per form. The same Zod schema validates in the form and in the API contract. | review |
| F2 | Every input has a visible label and shows its error next to it. `TextInput` and most other Astryx inputs contain their own `Field`: they are bound through the project's form hook and use their own `label` and `status`, with no extra `Field`. `Field` is used only around controls that show no label and have no `status` of their own (in 0.7.35, for example, `SegmentedControl`, whose required `label` is only its `aria-label`, and `Calendar`; `Switch` and `CheckboxInput` have their own); check `astryx component <Name>` before wrapping. Field errors in a problem-details response are mapped onto the fields (DEC-25). | a11y tests |
| F3 | Submit buttons show pending state and block double submission. Destructive actions confirm through `AlertDialog`. | tests |
| F4 | Unsaved changes prompt before navigation on long forms and wizards. Wizard progress survives reload. | tests |
| F5 | Every form is `RecordForm`, or `Form` below it, from `shared/form`. Both guarantee what a page cannot check by itself: nobody types into a form or sends it before React has started, a browser never writes a field into the URL, an answer opens no other page once the visitor has left or has asked for another page, and a form is sent once until its page is left (DEC-46). | GritQL plugin, tests |

## 6. Internationalisation and accessibility

| # | Rule | Enforced by |
|---|---|---|
| I1 | No user-visible string literal in components. All copy goes through the message catalogues, with ICU plurals and no string concatenation (DEC-39). | lint rule, types, test of the Arabic pages for other scripts |
| I2 | Numbers, money, dates and relative times are formatted only through the shared formatters: `Money` for money, next-intl with the formats in `shared/i18n/intl-config.ts` for the rest (DEC-40). | lint rule on `Intl` and `toLocaleString` everywhere except the shared formatters |
| I3 | Use logical CSS properties only (`inline-start`, not `left`). | lint rule on StyleX property names and values |
| I4 | WCAG 2.2 AA is the floor: full keyboard operation, visible focus, correct names and roles, 4.5:1 text contrast, no information by colour alone. | axe in end-to-end tests, manual screen-reader pass per release |
| I5 | Status is announced: async results use Astryx's announce hooks or `Toast`; route changes move focus to the page heading. | tests |
| I6 | Motion respects reduced-motion settings; nothing essential depends on hover. | review |

## 7. Performance

| # | Budget or rule | Enforced by |
|---|---|---|
| P1 | Storefront pages: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 on a mid-range phone profile. | `pnpm lighthouse` (DEC-56) |
| P2 | First-load budget per route group, only raised by a decision record. The budgets are in `tooling/lib/page-budgets.ts`, gzip: 70 kB CSS for every page; JavaScript 347 kB for the storefront, 362 kB in Arabic, and 416 kB for the other areas, 431 kB in Arabic; the Locations pages and the two pages around signing in have their own (DEC-37, DEC-42, DEC-45, DEC-52, DEC-59). Fonts have a budget too: 127 kB, 194 kB in Arabic. The dashboard starts from the 467 kB JavaScript of the M0 spike (DEC-29). | `budgets` gate; that a higher number has a decision: review |
| P3 | Lists over 100 rows are virtualised or paginated. | review |
| P4 | Heavy modules (charts, rich text editor, availability timeline, scanner) are loaded with dynamic import at the point of use. | bundle check |
| P5 | Images go through the framework image component with explicit dimensions. | linter |
| P6 | NEVER add manual `useMemo` / `useCallback` for speed without a profile showing the need; the React Compiler handles memoisation. | review |
| P7 | The React Compiler stays on. Components it skips are silent, so they are listed by a check at each milestone exit and either fixed or accepted (DEC-29). | build with `panicThreshold: 'all_errors'` at each milestone exit |

## 8. Testing and definition of done

A change is done only when all of these hold:

1. Types, lint, format, boundaries and dependency checks pass.
2. `packages/domain` changes have unit tests covering every branch of pricing, availability and status-transition logic touched (100 % branch coverage is required in that package).
3. New UI has component tests for its five states and its main interactions, run against the mock API.
4. A user journey that changed has an end-to-end test, run in English left-to-right and Arabic right-to-left.
5. Accessibility checks pass on every changed screen.
6. The Astryx doctor gate passes (DEC-22).
7. The pictures of what changed are new, for both systems, and somebody looked at them (see below).
8. Bundle and performance budgets hold.
9. Copy is in both locale catalogs.
10. Docs are updated when behaviour, a contract or a rule changed.

Tests assert behaviour through roles and labels, not implementation details or test ids. Tests NEVER share state or depend on order; the mock database is reset and reseeded deterministically for each test.

The component tests search for the packages they need on every run (`optimizeDeps.force` in the browser configurations of `apps/web` and `packages/ui`). Vite otherwise keeps the result of the last run, and a test that brings a new import then fails on a developer's machine with `Cannot read properties of null`, although it passes in CI.

An end-to-end test NEVER waits for `networkidle` after a reload. Chromium answers Next.js's prefetch of the current page from its cache then, and starts a request in the background to renew it, whose end DevTools never reports. The page is fine, but the test hangs. Wait for what the visitor sees, or for `expectHydrated`.

### Pictures

`pnpm check` compares pages and components with the pictures in `apps/web/e2e/pictures` and `packages/ui/test/pictures`, one folder for each system (DEC-49).

**To add a page or a component:** a line in `picturePages` or `showcaseWidths` in `tooling/visual/settings.ts`, and the same in the second list in `tooling/lib/pictures.ts`. `pnpm repository` says what is missing. The picture must be the same on every run. The suite stops the clock and waits until nothing has `aria-busy`, so a page that loads data shows that with `DataTable` or `LoadingState`, and its seed is fixed.

**After a change that can be seen:**

1. On a Mac, run `pnpm pictures:update`. Look at every changed picture and commit those that are right. Delete the pictures of a page or template that is gone, in both folders.
2. Push. The check in CI fails, because the pictures for Linux are still the old ones, and offers new ones.
3. `pnpm pictures:download <run id>` puts them in their place. It copies only pictures of the list, and fails if the download has anything else or if one is missing. Look at the pictures and commit them.

Never raise a threshold to get a picture through (DEC-50). When a check fails, the difference is in `apps/web/test-results` and `packages/ui/.vitest/attachments`, and for CI in the artifact `picture-differences`. For a page that differs only at the edges of shapes there is no picture of the difference: compare the file `…-exact.png` with the one in the repository.

## 9. Git and review

| # | Rule |
|---|---|
| G1 | Trunk-based: short-lived branches, squash merge, `main` always deployable. |
| G2 | Conventional Commits; the PR title is the squash commit message. |
| G3 | One concern per PR, target under 400 changed lines excluding generated files and snapshots. For the domain, contract and mock work of M1, tests and seed data do not count either. A larger PR states its reason (DEC-57). |
| G4 | Every PR fills the template: what and why, screenshots in both modes and both directions for UI, test evidence, the checklist from section 8. |
| G5 | CI is the gate, and it runs every check. For a PR that changes only `packages/contracts`, `packages/domain`, `packages/mock-api` and message catalogues, and documentation with them, the author may run fewer of them locally in M1 (DEC-57). No merge with a failing or skipped check; no disabling a rule inline (rule T9), and no skipped, focused or expected-to-fail test. |
| G6 | Dependencies are added deliberately: state why an existing dependency or Astryx itself does not cover the need. `@astryxdesign/*` versions move together, and every version is exact: `package.json` files contain only `catalog:` and `workspace:*`. |
| G7 | Secrets never enter the repository or client bundles. Environment variables are validated at startup by a schema. |

## 10. Rules for AI agents

1. Read `AGENTS.md` and docs 03–05 before changing code.
2. Follow the Astryx workflow in doc 04 section 8 for every UI change; never write Astryx code from memory.
3. Never weaken a check to make it pass: no disabling or suppressing lint rules, loosening types, deleting tests, or raising budgets. Stop and report instead.
4. Never add a dependency, a store, a swizzled component or a new architectural pattern without a decision record approved by a person.
5. Keep changes inside the task's feature; cross-feature changes are separate PRs.
6. Report honestly: what was done, what was verified and how, what was not.

## 11. Mechanical enforcement and its limits

What `pnpm check` and `pnpm lighthouse` enforce, as of M0 PR 4 and PR 5 (DEC-43 to DEC-56). CI requires both. "Partly" means that a tool catches the usual form and the rest is left to review.

These gates have a committed test of themselves, which fails when the gate stops working (DEC-33):

- **Lint rules and boundary rules:** fixtures that must be rejected (`lint:fixtures`, `depcruise:fixtures`). The script behind `lint:fixtures` has a test too.
- **`knip.json`, the list of gates in `pnpm check`, and in `turbo.json` the `inputs`, `outputs`, `dependsOn` and environment variables of each task and the global settings:** compared with a fixed list, like the exceptions in `biome.json`, all of `ci.yml` but its comments, the pages, limits, network, processor and exceptions of Lighthouse, and the size of the chunks in `next.config.ts` (DEC-45). A `package.json` with settings of knip is rejected, and so is a second `turbo.json` in a package.
- **The settings of the picture comparison and the list of the pictures:** compared with a fixed list too (DEC-50).
- **Suppression check, repository check, plain-Node check, doctor gate, budgets and check of the generated themes:** tests that run each script in a small repository of its own, and unit tests of the modules in `tooling/lib` (`test:tooling`).
- **The worker file of MSW and the setup of Zod:** a test that the served file is that of the installed version, and one that every module that takes code from Zod, in the packages and in the app, sets it up first (DEC-43). A schema that is created elsewhere before any contract is loaded is found only by the end-to-end tests of the policy.
- **The list of files whose StyleX reaches the app CSS:** a test that UI test files are not on it (`test:tooling`).
- **How the Lighthouse gate starts, reports and ends, and what its exceptions let through:** a test of the script with stand-ins for the server, the browser and Lighthouse, and unit tests (`test:tooling`).

These have none: `typecheck`, `knip`, `astryx integration check` and `verify`, the coverage threshold, the script behind `depcruise:fixtures`, and the tests themselves. They were proven by hand in PR #3. Neither has the guard of `env.server.ts`, which is Next.js's own check in the build.

| Rule | Enforced | By |
|---|---|---|
| T1 | Partly | `tsconfig.base.json` for every package; that a package does not loosen it is left to review |
| T2 | Partly | Biome (`any`, `!`, `as`), suppression check |
| T3 | Yes | Biome, `erasableSyntaxOnly` |
| T4 | Partly | Types, once a schema uses `idSchema` |
| T5 | Review | — |
| T6 | Partly | Biome, where it can infer the union |
| T7 | Partly | Types, a GritQL plugin on arithmetic with `.amount`, 100 % coverage of the helpers |
| T8 | Partly | `utcTimestampSchema`; periods and display are left to review |
| T9 | Yes | Suppression check; the exceptions in `biome.json` are compared with a fixed list |
| A1, A2, A3 | Yes | dependency-cruiser, except for the import forms listed below |
| A4 | Yes | dependency-cruiser with a list of allowed imports, for `mock-api` too; `contracts` and `domain` run in plain Node.js |
| A5, A6, A7 | Review | — |
| A8 | Yes | Biome |
| A9 | Yes | dependency-cruiser, knip |
| A10 | Partly | Types, for a path from the route helper. Unit tests compare the route helper and the navigation with the folders of `app`. That a `Link` gets no other path is left to review |
| U1, U2, U6, U9 to U11 | Review | — |
| U12 | Partly | Pictures of the pages in `tooling/visual/settings.ts` at the three widths, in both modes and directions (DEC-49). An end-to-end test that no shell is wider than the window. That a new page is added to the list is left to review |
| U3, U13 | Partly | Biome in the app and `packages/ui`, doctor gate in the app |
| U4 | Partly | A GritQL plugin on hex, colour functions, lengths and durations inside `stylex.create` and `stylex.keyframes` |
| U5 | Partly | Biome (also `<style>` and `<link>`), two GritQL plugins, the check of stylesheets and of `globals.css`, dependency-cruiser (`astryx-themes.ts`). A stylesheet that `preinit` from `react-dom` loads is left to review |
| U7 | Yes | Biome |
| U8 | Partly | `astryx integration check` and `verify`, for a component that has a doc |
| U14 | Partly | A GritQL plugin on imports |
| U15 | Partly | Production style test: missing CSS, layer order, prefix. Not `debug` |
| U16 | Yes | A GritQL plugin |
| D1, D3 to D5, D7, D9 | Review | — |
| D6 | Partly | Contract tests of `mock-api`: validation, permissions, conflicts and errors of each endpoint. The router rejects an answer that does not fit its schema. That a rule is missing in the mock is left to review |
| D2 | Partly | Biome and a GritQL plugin (`fetch`, `XMLHttpRequest`), dependency-cruiser (API client). A wrapper elsewhere in `shared/api` that calls the client may be imported by a component |
| D8 | Partly | Types and `problemSchema`; types also demand a text for every error code in each catalogue |
| F1 to F4 | Review | `RecordForm` has the pending state, the block of a second submission and the question about unsaved changes, with tests |
| F5 | Yes | `no-raw-form` (GritQL): `<form>` and `createElement('form')` anywhere but in `shared/form/form.tsx`. `noRestrictedImports`: `next/form`, which renders a form that writes its fields into the URL. The tests of that file check the rest |
| I1 | Partly | A GritQL plugin on text in JSX, and on props and object properties with a name such as `label`, `title` or `header`. Types and a unit test: the same messages and arguments in every catalogue, every form in each plural. dependency-cruiser and `server-only`: no catalogue in client code. An end-to-end test: no Latin letters on Arabic pages |
| I2 | Partly | Biome and a GritQL plugin |
| I3 | Partly | A GritQL plugin |
| I4 | Partly | axe on the home page of every area and its 404 page, on the two pages around signing in and on the Locations pages, for both demo tenants, in each of their languages, in light and dark, and on each component of `packages/ui`. axe does not measure outlines (WCAG 1.4.11), so a test in the browser reads those of the fields, checkboxes and radio buttons of the demo tenants. A preset that no demo tenant uses is left to review |
| I5 | Partly | End-to-end tests of the focus after a navigation, also from the drawer and the command palette. In the Locations slice also after a refused form, after a dialog and after another try, and its main journey with the keyboard. Announcements and other screens are left to review |
| I6 | Review | — |
| P1 | Partly | `pnpm lighthouse` on ten pages, with a slowed-down desktop browser; the numbers of CI count (DEC-56). Until 2027-03-31, three pages of the Locations may miss the limits for the blocking time and the performance score. A page whose title comes with its data is not one of them and would not pass. INP is not measured, nor is a real phone |
| P4, P7 | Not yet | P7 at each milestone exit |
| P2 | Partly | The `budgets` gate, for every page of the build; a page without a budget fails, and so does a language of a page. Fonts are counted for pages with HTML. Scripts that load later are not counted, except in an end-to-end test of eight pages (DEC-54). **Review only:** that a higher number comes with a decision record |
| P3, P6 | Review | — |
| P5 | Partly | Biome rejects `<img>`; dimensions are left to review |
| G1, G3, G4 | Review | — |
| G2 | Review | — |
| G5 | Partly | Biome and a GritQL plugin on tests that do not run; the check that a runner collects each test file. The protection of `main` requires the check `Check` before a merge |
| G6 | Partly | Check of exact versions, of settings that replace them, and of pnpm's release age; the reason is left to review |
| G7 | Partly | `env.ts` and `env.server.ts`; the build fails when client code imports the second; tenant records are kept out of the browser by dependency-cruiser and a test of the built scripts; `.gitignore`. There is no secret scan |

`turbo run typecheck` on its own needs `NEXT_PUBLIC_SITE_URL` and `DEFAULT_TENANT`, because `next typegen` loads the Next.js config; `pnpm check` sets them.

### Elements without an Astryx equivalent

Checked with `astryx component` and `astryx search` in 0.7.35; 0.7.36 has the same components. These stay allowed because Astryx has no component for them:

- `form`, in `shared/form/form.tsx` only (rule F5): Astryx's own docs for `FormLayout` say to wrap it in a native `<form>`. `fieldset` and `legend` for a group of controls that is not one component.
- `article`, `address`, `search`, `hgroup`, `figure` and `figcaption`: Astryx renders no such element for general use.
- `bdi`: text whose direction or language differs from the text around it. `Text` takes neither `lang` nor `dir`.
- `em`, `i`, `u`, `mark`, `sub`, `sup`, `del`, `ins`, `abbr`, `cite`, `q`, `samp`, `var` and `output`: `Text` has a weight and a strikethrough, but none of these meanings.
- `video`, `audio`, `picture`, `iframe` and `canvas`: `Lightbox` shows media only in an overlay.

`strong` and `b` are restricted in favour of `Text` with `weight`, which sets the look but not the meaning of stress.

### Known ways around the gates

Confirmed in review and accepted for now. A reviewer looks for them:

- **Elements and props:** a tag name in a variable, `createElement` for anything but a form, and `style` or `className` passed through a spread.
- **Style values:** a raw value in a local `const`, in `defineVars` or in `createTheme`; named colours, `color-mix()` and viewport units in `stylex.create`; the units `ch` and `in`; computed values such as `6 + 7`; computed style keys.
- **Stylesheets:** `CSSStyleSheet.insertRule`, and `preinit` from `react-dom` with another stylesheet.
- **Scripts and HTML:** `dangerouslySetInnerHTML` passed through a spread, `preinit` and `preload` from `react-dom` with a script, `import 'next/script.js'` (and `'next/form.js'` in the same way), `document.createElement('script')`, `<iframe srcDoc>`, `new Function(…)`, `insertAdjacentHTML?.(…)`, ``el[`innerHTML`]``, and `Object.assign(element, { innerHTML })` or `Reflect.set`.
- **Cookies:** `Object.assign(document, { cookie })`, `Reflect.set(document, 'cookie', …)`, and `document` in a variable of another name. Biome does not reject `localStorage` and `sessionStorage`, which throw in the same way where a browser refuses them: a use of one needs a guard. For the `cookieStore`: `globalThis.window.cookieStore`, `window.window.cookieStore`, `parent.cookieStore`, `document.defaultView?.cookieStore`, and `const w = window; w.cookieStore`.
- **Direction:** `no-physical-properties` does not see shorthands with four values (`padding`, `margin`, `inset`, `borderRadius`, `borderWidth`); quoted keys such as `'margin-left'`; `translateX`, `translate` and `transformOrigin`; `backgroundPosition` and `objectPosition`; `justifyContent: 'left'`; and `linear-gradient(to right, …)`.
- **Copy:** a text in a variable, in an array, in a function's return value or in a property with another name, such as `const text = 'Save'`; `String('…')` and `['…'].join()`; the props `value` and `name`; the `.ts` files of `packages/ui`; `aria-label` passed through a spread; and an Arabic text in a component, which the search for Latin letters does not see either. An Arabic text that was left in English is found only on a page and in a state that an end-to-end test opens in Arabic.
- **Budgets:** the numbers in `tooling/lib/page-budgets.ts` are in no second list, unlike the settings of the pictures. One that is raised by 10% passes every gate, and only a reviewer sees that the decision record is missing. Also `next/dynamic` with `ssr: false` and other scripts that load later, such as the dialogs of the Locations slice and the mock API, on a page that `first-load.spec.ts` does not open. Of fonts, only those for body text and headings count: not the code font, nor a font in the rules of a component or in `stylex.create`.
- **Data in the scripts:** `client-bundle.spec.ts` looks for the values of the seed and for samples of the catalogues, not for all of their texts.
- **Gates:** the command of a gate in a `package.json`, such as `budgets` or `test:e2e`, can be changed to something that always passes. Only the list of gates in `pnpm check`, the command `pnpm lighthouse`, all of `ci.yml`, the settings of `turbo.json` named above, `test:e2e` of the app and `test` of `packages/ui` are fixed. A second workflow with a job named `Check` is not noticed.
- **Pictures:**
  - An option that hides a difference, passed through a variable (`{ mask }`) or from a file outside the folders of the two suites.
  - A test that is different while the lines that `repository` looks for stay, such as a list of pictures that is replaced before the loop, or a page that is emptied before the comparison.
  - In Vitest, a filter that arrives in the configuration through a spread or from another file: the last test counts only if its file runs. In Playwright the reporter counts.
  - The reporter counts for the command `playwright test` only, so that a part of the suite can run alone. `repository` fixes that command.
  - A page that hides its own content, and a change of both lists or of a picture that nobody looked at.
  - An old set for macOS (DEC-49).
- **StyleX import:** `require`, and StyleX destructured or assigned to another name.
- **Network:** `const g = globalThis; g.fetch(…)`, `Reflect.get(globalThis, 'fetch')`, `document.defaultView?.fetch`, `globalThis.window.fetch`, and `fetch` destructured in a parameter; `declare const fetch` in `domain`. `sendBeacon`, `EventSource` and `WebSocket` are not covered, because rule D2 names `fetch`; the first use of one needs a decision.
- **Zod setup** (DEC-43): the test finds modules that import Zod. It does not see Zod loaded with a name in a variable, or a schema that is made from another one, such as `locationSchema.extend(…)`, in a module without that import; the first schema has set Zod up by then.
- **Imports for a side effect** (DEC-45): the test reads `import '…'` with a path of the app. A module that is imported for a name that nobody uses, such as `import { x } from './setup'`, is dropped as well.
- **Routes of the mock API** (DEC-43): types tie the handlers to their table. A table that is never passed to `createMockApi` answers `route_not_found`, and only a test of the feature sees that.
- **Formatting:** `toLocaleDateString` that was destructured first, and `global.Intl`.
- **Tests:** a skip from inside a test, such as `({ skip }) => skip()`, `const t = it.skip` or `describe.configure({ mode: 'skip' })`.
- **Biome configuration:** a nested one that git ignores. It affects only the machine it is on, because it cannot reach CI.
- **Imports:** a dynamic import with a template literal is not resolved by dependency-cruiser. Such an import of `astryx-themes.ts` is stopped by the size budget only.
- **Types:** the `any` that `JSON.parse` returns, and the `!` of a definite assignment.
- **Money:** arithmetic on an amount that was destructured or copied to a variable first.
- **Doctor:** it reads `apps/web` only, so `packages/ui` depends on lint.

### Paths left out of lint

| Path | Left out of | Reason |
|---|---|---|
| `tooling/lint-fixtures`, `tooling/boundary-fixtures` | Biome, the root `tsconfig.json`, knip, the check of versions and of test files | Break the rules on purpose |
| `apps/web/public/mockServiceWorker.js` | Biome; an entry for knip | A copy of the file in `msw`, compared with it by a test (DEC-43) |
| `apps/web/src/shared/testing` | The boundary rule on development packages | Helpers of the tests; another rule keeps the app from importing them (DEC-47) |
| `tooling/lint-fixtures` | Suppression check, stylesheet check | Breaks the rules on purpose |
| `apps/web/src/astryx-themes.ts`, `apps/web/src/themes/gaffyard/gaffyard.*` | Biome, unused exports in knip; the CSS file also the stylesheet check | Generated, and compared with what the Astryx CLI generates |
| `*.md`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | Biome | Not formatted by it |
| `apps/web/src/shared/api/api-client.ts` | `fetch` restrictions | The one place that calls it (D2) |
| `apps/web/src/shared/i18n/messages`, `*.test.ts`, `*.test.tsx`, `*.mjs` | Hard-coded copy | The catalogues themselves, tests, and the generated description of the brand theme (DEC-39) |
| `apps/web/src/shared/i18n`, `packages/ui/src/Money.tsx` | `Intl` restrictions | The shared formatters (I2). In `Money.tsx` only the bare `Intl` is allowed |
| `packages/domain/src/money.ts`, `*.test.ts`, `*.test.tsx` | Money arithmetic | The helpers themselves, and tests |
| `apps/web/src/app/[tenant]/[locale]/layout.tsx` | Stylesheet imports | Imports `globals.css` |
| `apps/web/src/shared/theme/inline-script.tsx` | `dangerouslySetInnerHTML`, restricted elements | The one inline script (DEC-35) |
| `apps/web/src/shared/theme/color-mode-cookie.ts` | `document.cookie` | Stores the colour mode (DEC-35) |
| `apps/web/src/shared/auth/mock/demo-user-cookie.ts` | `document.cookie` | Stores the demo user until M8 (DEC-59) |
| `apps/web/src/features/*/index.ts` | Barrel files | The public entry of a feature (A8) |
| Everything outside `apps/web/src` and `packages/ui` | Elements, inline styles, style props, `fetch` and `Intl` as bare names | No UI there; `contracts` and `domain` have no `fetch` type |
