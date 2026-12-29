# 03 — Architecture

Client-first, server-ready. The front end is built against a real HTTP contract served by a mock API, with all business logic in framework-free packages, so the later server replaces the mock without changing screens.

## 1. Stack

Versions are the current stable releases on 2026-12-25. The exact pins are in the catalog of `pnpm-workspace.yaml`.

| Concern | Choice | Version line |
|---|---|---|
| Runtime | Node.js | 24 LTS, ≥ 24.15 (required by Vitest 5; Astryx CLI needs ≥ 22.13) |
| Package manager | pnpm workspaces | 12.x |
| Task runner | Turborepo | 2.x |
| Language | TypeScript | 6.0.x, with a tsconfig that is already valid for 7 (section 11) |
| Framework | Next.js, App Router, Turbopack, Cache Components on | 16.5.x |
| UI runtime | React, React Compiler on | 19.3.x |
| Design system | Astryx (doc 04) | 0.7.36, exact |
| Own styles | StyleX | 0.19.x |
| Server state | TanStack Query | 5.x |
| Forms | TanStack Form + Zod | 1.x + 4.x |
| URL state | nuqs | 2.x |
| Client state | Zustand (three stores only, rule D5) | 5.x |
| Schemas | Zod | 4.x |
| Mock API | MSW service worker, or a Route Handler in builds that select it (DEC-23); deterministic seed data, written by hand (DEC-43) | 3.x |
| Product copy i18n | next-intl | 4.x |
| Charts | Recharts behind a wrapper | 3.x |
| Lint + format | Biome (with its `next` and `react` rule domains and small GritQL plugins, DEC-24) | 2.x |
| Architecture checks | dependency-cruiser (layer and feature boundaries, cycles) + knip (unused files, exports, dependencies) | current |
| Unit tests | Vitest, Node project | 5.x |
| Component tests | Vitest Browser Mode (Playwright provider, real Chromium) | 5.x |
| End-to-end, accessibility, visual | Playwright + axe, against `next build` + `next start`; pictures of components with Vitest Browser Mode (DEC-49) | 1.65.2, exact |
| Hosting | Vercel (preview per PR) | — |

## 2. Repository layout

```
gaffyard/
├─ apps/
│  └─ web/                      Next.js application
├─ packages/
│  ├─ contracts/                Zod schemas, API route table, error codes, permission keys
│  ├─ domain/                   Pure business logic: pricing, availability, state machines, money, permissions
│  ├─ mock-api/                 The mock API as a function from request to response, its store and seed data (uses contracts + domain)
│  └─ ui/                       Product components on Astryx, registered as an Astryx integration
├─ tooling/                     The gates behind `pnpm check` and `pnpm lighthouse` with their fixtures, lint plugins, shared
│                               StyleX, coverage and picture settings
├─ docs/                        These documents, decision records
├─ AGENTS.md                    Project rules and commands; points to apps/web/AGENTS.md
├─ CLAUDE.md                    One line, `@AGENTS.md`
└─ turbo.json, pnpm-workspace.yaml, tsconfig.base.json, biome.json, .dependency-cruiser.mjs, knip.json
```

The managed Astryx block is in `apps/web/AGENTS.md` and `apps/web/CLAUDE.md`, because `astryx init` writes only to the folder it runs in (DEC-27).

`contracts` and `domain` run in plain Node.js without a build step: relative imports carry the `.ts` extension, and a gate imports every module of both with `node` alone (rule A4).

A later `apps/api` implements `contracts` using `domain`. If the server is not written in TypeScript, `contracts` is exported as OpenAPI and `domain` becomes its executable specification through its test suite.

### Inside `apps/web/src`

```
app/                            Routing only (rule A6)
  globals.css                   The one stylesheet that is written by hand (rule U5)
  [tenant]/                     Root param set by proxy.ts from the host (DEC-21); not in public URLs
    [locale]/
      (storefront)/             Public catalog, booking, help, advisor
      (auth)/                   Sign-in, sign-up, invite, reset
      account/                  Customer portal
      ops/                      Staff operations console
      admin/                    Back office
      layout.tsx                The document: language, theme, title of the tenant
                                Each area has its shell in `layout.tsx`, `error.tsx`, `not-found.tsx`, and
                                `[...path]/` for a 404 inside the shell (DEC-52, DEC-55)
  global-error.tsx              When a shell or the document itself fails (DEC-55)
  api/                          tenant-theme/[file]: the stylesheet of a tenant (DEC-36); [[...path]]: the mock API in builds that select it, otherwise a 404 as problem details (DEC-23, DEC-34, DEC-43)
features/                       One folder per business capability
  catalog/  gear-list/  booking/  quotes/  orders/  fulfilment/
  inventory/  availability/  maintenance/  incidents/  customers/
  billing/  pricing/  messaging/  documents/  analytics/
  team/  tenant-settings/  theme-studio/  advisor/  notifications/
    api/                        Query and mutation option factories, key factory
    components/                 Feature components
    model/                      View models, selectors, feature-only types
    index.ts                    The only public entry (rule A2)
shared/
  api/                          API client, error type, query client setup, `DataProvider`; `mock/` has the host in the browser
  form/                         The one `<form>`, `useRecordForm` and `RecordForm`, the Astryx inputs bound once (DEC-25), error codes of fields
  delete/                       The question before a deletion, and what follows the answer (DEC-46)
  list/                         Position, order, search and focus of a list whose state is in the URL (DEC-44)
  auth/                         AuthPort, session context, `can()` and `<Can>`
  tenant/                       Tenant lookup by host and slug, and the tenant's theme. Later the tenant
                                context: branding, currency, time zone, features
  theme/                        Light and dark mode: script, store, switch, cookie. Theme presets
  i18n/                         Locales, message catalogues, date and number formats, language switch, `ClientMessages`
  providers/                    Root provider composition
  shell/                        The shells, the navigation of each area, error and 404 screens (DEC-52, DEC-53)
  compositions/                 Named cross-feature screen compositions (rule A3)
  lib/                          Small framework-level utilities, including the route helper (rule A10)
  testing/                      Render helper and setup of the component tests. Only tests import it
themes/                         Brand theme source and built output
astryx-themes.ts                Generated by `astryx theme add`: the registered themes. The app does not load it (DEC-36)
proxy.ts                        Tenant resolution and the locale prefix; later route gating
env.ts                          Public environment, safe in the browser
env.server.ts                   Server environment; importing it from client code fails the build
env.schema.ts                   Schema of the server environment, also used by next.config.ts
```

`app`, `features` and `shared` are the only layers. They may import `env.ts`, `env.server.ts` and the built brand theme `themes/gaffyard/gaffyard.js` from the root of `src` and nothing else there, and a file outside the layers may not import `app` or `features`. A new file at the root is therefore a change to the boundary rules.

The environment has three variables, all validated when `next.config.ts` loads, so a wrong value stops `next dev`, `next build` and `next start`:

- `NEXT_PUBLIC_SITE_URL` is required for a production build and has a default only in development. On Vercel it is derived from the platform's own variables: the production domain, or the branch URL of a preview. `next.config.ts` hands the result to the code, so the browser and the server read the same value.
- `DEFAULT_TENANT` is the slug of the tenant for hosts that belong to none. It is required for a production build, on Vercel too, and has a default only in development.
- `NEXT_PUBLIC_MOCK_API_HOST` selects the host of the mock API in this build: `service-worker`, the default, or `route-handler` (DEC-43).

## 3. Rendering strategy

| Phase | Storefront | Portal, ops, admin |
|---|---|---|
| Client-first (mock API) | Server-rendered shells and static content; data fetched in the browser through TanStack Query | Same |
| With a real server | Server prefetch + hydration per route for SEO and first paint; cached where content is public | Client fetching stays; these are authenticated, highly interactive apps |

Why data is fetched in the browser during the client-first phase: the mock database lives in the browser (persisted to IndexedDB so the demo behaves like a real product across reloads), so only the browser can read it. Because every query is defined once as an option factory (rule D2), turning on server prefetch later is a per-route change, not a rewrite.

## 4. API contract

Defined in `packages/contracts` before any screen is built.

| Topic | Convention |
|---|---|
| Style | REST over JSON, base path `/api/v1`, plural resource nouns, tenant taken from the session, never from the URL |
| Ids | Prefixed, sortable, opaque: `ord_…`, `ast_…`; separate human numbers (`Q-2026-00042`) |
| Lists | Cursor pagination (`cursor`, `limit`), `sort`, typed `filter[...]` parameters; response `{items, nextCursor, total?}`, with `nextCursor: null` on the last page. The page keeps the trail of cursors in its URL as the way back (DEC-44). `limit` is a string of digits from 1 to 100 and defaults to 25 |
| Errors | RFC 9457 problem details with a stable machine `code`. Optional: `fieldErrors`, a `Record<path, {code, message}[]>` keyed by the dotted path of the request field, and `correlationId`, which finds this occurrence in logs and error reports |
| Concurrency | Each mutable resource has a `version`; updates send it and get `409` on conflict |
| Idempotency | `Idempotency-Key` header on payment, stock and status-transition mutations |
| Money | `{amount, currency}` in minor units. The number of minor-unit digits comes from the ISO 4217 table in `contracts`, never from `Intl`, whose display digits differ for 16 circulating currencies (IQD, HUF and IDR, for example) |
| Time | ISO-8601 UTC, always with milliseconds and `Z`, as `Date.prototype.toISOString` writes it, so that string order is time order; rental periods `[start, end)` |
| State changes | Explicit action endpoints (`POST /orders/{id}/check-out`), never free-form status patches |
| Realtime (later) | Server-sent events channel for order, stock and message changes; the client treats events as invalidation hints |

The API client in `shared/api` is a thin `fetch` wrapper around the endpoint tables of `contracts`: the origin of the page as base URL, credentials, problem details → `ApiError`, and a check of every answer against the schema, in production too (DEC-44).

## 5. Mock API

Hosting follows DEC-23. Handlers are plain `Request → Response` functions in one route table, shared by every host and by the contract tests.

| Host | Used for | Data |
|---|---|---|
| MSW service worker | Default: development and the hosted demo | Private to each visitor; survives reloads through IndexedDB |
| Next.js Route Handler | Builds that select it, for checks made with plain HTTP on the computer that runs them. Never public (DEC-43) | Shared by all visitors of a server instance; lost on restart |
| None: the function is called directly, in Node | Contract tests | Reset and reseeded for each test |

- The host is selected per build by a validated environment variable. The Route Handler is included only in builds that select it, and there is no runtime fallback between hosts.
- A build with the Route Handler is started with `pnpm --filter @gaffyard/web start --hostname localhost`. Without `--hostname`, `next start` listens on every address of the computer, and anyone in the same network can read and write the data. Nothing enforces the option. Enforced are the build variable, the refusal on Vercel and a warning in the log at the first request (DEC-43).
- The API client waits for the worker before its first request. The UI is never gated on the worker: a component that hid its children until the worker was ready broke Next.js's instant-navigation check.
- The worker's start promise is remembered, because React Strict Mode starts it twice in development. The UI is not held back while the worker starts, but a failed or blocked start shows a blocking, recoverable error state: what happened, and a retry action that clears the remembered promise.
- An in-memory relational store with deterministic seed data (fixed seed), persisted to IndexedDB in the browser, with a visible "reset demo data" action. Writes are per record, never a whole snapshot, so two open tabs do not overwrite each other; a two-tab test proves it.
- Handlers are thin: parse with `contracts`, authorise and compute with `domain`, respond. Rule D6 applies: same validation, permissions, transitions and errors as production.
- Configurable latency and failure injection (an error for an endpoint, a forced `409` among them, and offline; always or never, no error rate) so loading, error and conflict states are developed and tested deliberately.
- The router checks every answer against its schema and turns one that does not fit into a `500`, so the mock cannot drift from the contract unnoticed.

## 6. Multi-tenancy

- A tenant is one rental house. Every business record carries `tenantId`; the session fixes the tenant.
- Resolution is by host (`{tenant}.<domain>` or a custom domain) in `proxy.ts`, which looks the host up in the host map and passes the tenant to the app as a root param (DEC-21).
- The proxy rewrites `/en/gear` to `/<tenant>/en/gear`. A path without a locale of the app is redirected to the same path with the default locale of the tenant in front, whatever the languages of the browser are. A locale that the app has and the tenant does not offer is a 404 in the default locale of the tenant (DEC-38). Requests for `/_next/static/`, `/_next/image`, `/api` and everything below it, `/favicon.ico` and `/mockServiceWorker.js` do not go through the proxy.
- `Host` is the only header that counts. A reverse proxy in front of the app must pass it on unchanged, because `X-Forwarded-Host` is ignored. The app itself must not be bound to a loopback address such as `127.0.0.1` or `::1`, also not behind a reverse proxy on the same machine, because every page would redirect without end. Use `--hostname localhost`, with `localhost` as the upstream of the reverse proxy too, or the default behind a firewall. Every shared cache must have the host in its key (DEC-34).
- The proxy is not a security boundary: anyone can send any `Host` header. The tenant it finds selects a look and nothing else.
- Next.js stores the 404 of `[tenant]/[locale]` for each path, so no path may reach that page past the proxy. `/api` itself and unknown paths below `/api/` and `/_next/static/` end in `app/api/[[...path]]`, a 404 that no cache stores (DEC-34).
- `<tenant>.localhost` works in development and for a production build on one's own machine (DEC-34). A host that is not in the map, such as plain `localhost` or a Vercel preview URL, resolves to the tenant named by the validated environment value `DEFAULT_TENANT`. From M8 on, an unknown host in production is a 404 instead (doc 06).
- Client-first phase: seeded demo tenants, resolved the same way; the development switcher moves to the other tenant's host instead of storing the tenant in a cookie, so that one URL never has two versions of its HTML. The host selects the branding; the API still takes the tenant from the session (section 4).
- `TenantContext` provides branding (theme preset, accent seed, logo), currency, time zone, the locales the tenant offers and the default one, business hours, enabled features and policy settings (deposit, damage waiver, buffer times).
- Tenant-specific look is applied only through the theme (doc 04 section 3), never through conditional styles.
- The tenant's whole theme, the preset recoloured with the accent, is one stylesheet linked in `<head>`, so the first paint already has the tenant's colours. The server generates it on the first request and remembers it. Its URL, `/api/tenant-theme/<slug>.<locale>-<hash>.css`, contains a hash of the CSS, so browsers and CDNs may keep it for a year; an old URL gets the current CSS, which nothing keeps (DEC-21, DEC-36). The locale is there because the font stack of Arabic is another one (DEC-41). No page loads the CSS of another preset. Until M8 it reads tenant settings from the seed data; an accent edited in the theme studio is applied in the browser after hydration, with a brief flash that is an accepted limitation of the mock phase.
- The home page is prerendered for every known tenant. In M0 to M7 that is every tenant, because they all come from the seed data. From M8 on, a tenant that was added after the build is meant to be rendered on its first request. That cannot happen yet and is not verified.
- The records of all tenants stay on the server: only `shared/tenant/tenants.server.ts` and `env.schema.ts` import them, and client components get what they show as props (DEC-36).
- JavaScript that reads token values (`useTheme`) sees the tenant's values, because the browser gets the tenant's theme object (DEC-36).

## 7. Authentication and authorisation

- `AuthPort` (`signIn`, `signOut`) with a mock adapter now and a real one in M8; no component but the sign-in form knows which is active, and besides `shared/auth` and the hosts of the mock API only the sign-in page imports the mock, for its list of users. The mock session is a cookie with the id of a demo user, and it protects nothing (DEC-59). `switchAccount` comes with the first screen that needs it (DEC-32).
- Permissions are fine-grained keys in `contracts` (`order.read`, `order.check_out`, `invoice.refund`, …). Roles are named sets of permissions, editable per tenant.
- Enforcement is layered: `proxy.ts` gates route groups for navigation, `<Can>` and `can()` shape the UI, and the API (mock included) is the authority and returns `403`.
- Customer accounts have their own roles (owner, manager, crew, accounts payable) scoped to the customer organisation.

## 8. State model

| Kind | Home | Notes |
|---|---|---|
| Server state | TanStack Query | Key factory per feature; stale times set per resource class (reference data long, availability short); optimistic updates for board moves and list edits |
| URL state | nuqs | Filters, sort, trail of cursors, tabs, date range, selected row |
| Form state | TanStack Form | Schema shared with the contract |
| Global client state | Zustand | Gear list, UI preferences, command palette only |
| Local UI state | `useState` / `useReducer` | Everything else |

## 9. Cross-cutting

- **Errors:** an error boundary per area, inside its shell, and `global-error.tsx` for the rest (DEC-55); typed `ApiError` drives inline `Banner`, field errors or `Toast`; unknown errors go to the reporting port, `shared/reporting`, with a correlation id, the `correlationId` of the problem details when the API sent one. An error in a server component reaches the browser with a `digest` only, so the server logs both (M8).
- **Ports for outside services:** no vendor SDK is imported outside its adapter.
  - Each port is named here; its interface and mock adapter are written when the first screen needs it, not before (DEC-32).
  - Used by screens planned for the client-first phase: auth, payments, file storage, error reporting, analytics, feature flags and the advisor model.
  - Deferred until a screen needs them: identity verification, email and SMS delivery, accounting sync, and crew and vehicle scheduling.
- **Security now:** security headers on every response, set in `next.config.ts` from `security-headers.ts`: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy` (camera for this origin only, for scanning) and a Content-Security-Policy in Report-Only mode. End-to-end tests check the headers, and that the home page, the 404 page and the Locations pages of both demo tenants break no rule of the policy. The inline script for the colour mode and the tenant stylesheet needed no change of the policy: `script-src` already allows inline scripts for Next.js's own, and the stylesheet has the same origin. `Strict-Transport-Security` is left to the host: Vercel sends it for each custom domain, without `includeSubDomains`. Another host must be configured to do the same. Also: sanitised rich text; schema-validated environment; no secrets in the client. A strict `script-src` conflicts with static rendering in Next.js 16; the choice is open and is made before M7 (DEC-30). With the server: session cookies, CSRF protection, rate limits, audit trail.
- **Observability:** web-vitals and client errors reported from `instrumentation-client.ts` through the reporting port.

## 10. Quality pipeline

Two commands run every gate, locally and in CI: `pnpm check`, and `pnpm lighthouse` for the loading times, which needs the processor to itself (DEC-56). In CI they are two jobs that run at the same time, and the required check `Check` needs both. There is no pre-commit hook: `pnpm check` takes seconds when cached (a run in CI, where nothing is cached, takes about four minutes, and Lighthouse five), and a hook that covers less would suggest more than it proves.

CI on every PR. The locale parts of step 10 arrive with the code they check (doc 06):

1. Install with frozen lockfile.
2. Typecheck all packages.
3. The generated theme files are what the Astryx CLI generates (`themes`): a script generates them again in a temporary folder and compares. Biome lint and format check with warnings as errors, over the app and every package including `packages/ui`; the committed failing fixtures of each GritQL plugin and restriction must still fail; the suppression check (rule T9); exact versions with nothing that replaces them, one stylesheet, one Biome configuration with the agreed exceptions, the agreed list of gates in `pnpm check` and settings of knip and Turborepo, no test file that no runner collects, and the agreed settings and complete pictures of step 11.
4. Architecture boundaries on resolved paths (including the API client restriction, rule D2), circular dependency, unused export and unused dependency checks. The dependency-cruiser exit code is the number of errors, so CI tests for non-zero. Each boundary rule has a fixture that must fail.
5. Unit tests (`domain`, `contracts`, `web`, and the gate scripts in `tooling`), `contracts` and `domain` in plain Node.js, with the coverage gate on `domain`. Thresholds are defined once and applied to both root and package runs, because a root Vitest run ignores a package's own threshold.
6. Contract tests (mock handlers vs schemas), as unit tests of `mock-api`.
7. Component tests of `packages/ui` and of the app, the latter against the mock API in the service worker (DEC-47).
8. Production build.
9. The Astryx doctor gate script (DEC-22), `astryx integration check --strict --next` and `astryx integration verify` (DEC-27).
10. End-to-end tests with accessibility checks, in both locales. They include the theme-mode flash test (DEC-20), the test that unknown paths fill no cache (DEC-34), the search for tenant data in the scripts (DEC-36), the check that a `packages/ui` component keeps its styles in a production build (DEC-19) and the two-tab mock store test (DEC-23).
11. Visual regression (DEC-49): each page and each template of `packages/ui` in the list in `tooling/visual/settings.ts`, compared with a picture in the repository, in light and dark and in both directions. The pages run with step 10, the templates with step 7.
12. Size budgets for JavaScript, CSS and fonts (`budgets`, DEC-37, DEC-42): for every page of the build, a script adds up, after gzip, what the browser loads first. The home page has a budget for each language. An end-to-end test counts what a browser really loads (DEC-54).
13. In the job of its own, Lighthouse measures ten pages of the production build three times each, as on a slow phone, and compares the medians with fixed limits (`lighthouse`, DEC-56).

Lint, enforcement and toolchain details are in DEC-24 and DEC-27; what the gates cannot see is in doc 05 section 11. A second workflow runs `pnpm audit --prod` every week and does not block PRs. A preview deployment for each PR needs the owner's Vercel authorisation and is not set up yet (doc 06).

## 11. Framework configuration decisions

Settled by reading the current official docs and by the M0 spikes (evidence and links in doc 07):

| Topic | Decision |
|---|---|
| Bundler | Turbopack for `dev` and `build` (the Next.js 16 default). No custom `webpack` config, which would fail a default build. |
| `next.config` flags | `cacheComponents: true` with `partialPrefetching: true`, `typedRoutes: true`, `reactCompiler: true`, `experimental.optimizePackageImports: ['@astryxdesign/core']`, `agentRules: false` and `experimental.agentUpgrade: false` (`next dev` otherwise writes two blocks of its own into `AGENTS.md`, DEC-27), `poweredByHeader: false` and `headers` (section 9). |
| Typed routes | `typedRoutes` stays on but is not relied on: next-intl's and Astryx's `Link` accept any path. Internal links go through the project's route helper (rule A10, DEC-26). |
| React Compiler | On. It skips components it cannot compile without reporting them, so a check with `panicThreshold: 'all_errors'` at each milestone exit lists them (DEC-29, rule P7). |
| Cache Components consequences | Anything reading cookies, headers, params or search params sits inside `<Suspense>`; caching is opt-in with `'use cache'`; segment exports such as `dynamic` and `revalidate` are not used. URL-state hooks are always under a Suspense boundary. `usePathname` in the navigation of a shell is not, so a page with an unknown param needs `instant = false` (DEC-53). |
| Request interception | `src/proxy.ts` (Node runtime). It does locale routing, tenant resolution and an optimistic session check for redirects only. It is never the security boundary. |
| TypeScript | 6.0.x. Next.js 16.5 supports TypeScript 7 only behind an experimental flag (`experimental.useTypeScriptCli`). The tsconfig avoids everything 7 removes (`baseUrl`, legacy `moduleResolution`) so the move is a version bump later. |
| StyleX compile | The project's own small Turbopack loader plus `@stylexjs/postcss-plugin`, `@stylex;` in global CSS, and `useCSSLayers.before` listing Astryx's three layers (DEC-19). There is **no Babel config file**: the loader runs Babel only on files that import StyleX, and Next.js runs its own React Compiler pass on client files. The StyleX-documented `withStylex` is not in any published release (latest 0.19.2) and replaces the loader once it is. Fallback: the setup in Astryx's `apps/example-nextjs-stylex`, a `babel.config.js` plus the PostCSS plugin. |
| StyleX settings | `classNamePrefix: 'gy'`; `debug: false`; options passed as loader options so Turbopack's cache keys on them; alias paths built from `process.cwd()`, never `__dirname`; the PostCSS `include` lists `packages/ui/src`, and packaged components live only under that path, otherwise their CSS is missing without an error; `turbopack.root` is the workspace root. `transpilePackages` is not needed. |
| Theme mode | A small blocking script in `<head>` sets the attributes on `<html>` from the mode cookie before the first paint; without a stored choice it changes nothing, and the static HTML has the tenant's default mode (DEC-20, DEC-35). `<html>` holds the mode, and Astryx's `Theme` stays on "system" and follows its `color-scheme`. One layout effect puts the attributes back after `Theme` has started and after a change of the language. No context above the pages has the mode, because a change of it would make React throw the HTML of the server away. Pages stay static. The root layout never reads `cookies()`, which would make every page dynamic. |
| Lint | `next lint` no longer exists. Biome runs directly; architecture rules that Biome cannot express run in dependency-cruiser. |
| Query client | Per-request client on the server, singleton in the browser, default stale time above zero. Query definitions use `queryOptions` factories. Server prefetch uses the API current at install time (the docs have moved from `prefetchQuery` to `queryClient.query`). |
| Forms | `createFormHook` binds Astryx's inputs once, giving a project `useAppForm`. `TextInput` and most other Astryx inputs contain their own `Field`; `Field` is used only around controls that show no label and have no `status` of their own (rule F2, DEC-25). Zod schemas are passed directly (Standard Schema, no adapter). |
| Locale routing | The project's own few lines in `proxy.ts`, together with the tenant rewrite. next-intl's middleware is not used: by default it reads `X-Forwarded-Host` and sets a cookie, and it knows no tenant (DEC-38). next-intl does messages and formats on the server (DEC-39), and in client components with the namespaces that a page hands over (DEC-45). `<html lang dir>` comes from the project's own table of locales; the locale is read through root params, which is the pattern compatible with Cache Components. They do not exist in Server Actions and Route Handlers. Astryx's Arabic catalogue is registered under `ar` (DEC-28). |
| Tests | Async Server Components are not unit-testable in Vitest; they are covered end to end. |

## 12. Status of the M0 spike list

The spikes ran on 2026-12-25 on macOS with headless Chromium. Evidence is in doc 07 section 6.

| # | To prove | Status | Result |
|---|---|---|---|
| 1 | StyleX compilation of app code under Turbopack, with Astryx layers ordered correctly, and its effect on build time | Done | DEC-19 |
| 2 | `next/font` does not conflict with Babel-based transforms | Done | No conflict under Turbopack, with either StyleX setup. All fonts come from the `fonts.css` of the themes, the Arabic one too (DEC-41); `next/font` is not used |
| 3 | React Compiler together with Astryx components and the StyleX loader | Done | Works; skipped components are silent (DEC-29) |
| 4 | MSW 3 service worker under Turbopack in development and on a Vercel preview, including handler hot reload; the Route Handler as the alternative host | Partly done | Both hosts work locally in development and production builds (DEC-23, DEC-43); a Vercel preview was not tried |
| 5 | `astryx theme add`, `theme build` and runtime `themePalette` together for tenant branding, with no flash on first paint | Done | DEC-20, DEC-21 |
| 6 | Astryx integration manifest for `packages/ui` in a pnpm workspace, and which `integration check --strict` findings fail the build | Done | DEC-27; doc 04 section 7 |
| 7 | next-intl with Cache Components and root params, Arabic right-to-left end to end | Done | DEC-28, DEC-38 to DEC-41; charts need project work |
| 8 | dependency-cruiser rules for A1–A3 and A9 on the real folder layout | Done | DEC-24; A4 is covered too |
| 9 | Measured baselines for the bundle and Lighthouse budgets | Done | Bundle sizes measured (DEC-29) and enforced (DEC-37, DEC-42, DEC-52); Lighthouse is a gate (DEC-56) |

Nothing on the list is entirely undone. Points that remain open are listed in doc 07 section 6 under "Not yet verified".

## 13. How to add a feature

The Locations slice is the worked example (DEC-46). A feature is built in this order, because each step uses the one before it. Where a step names a list with a fixed number, the gate that checks it fails until the list is changed too.

1. **Domain model, doc 02.** The record with its fields, its rules, and what keeps it from being deleted. A rule that no document has needs the owner's approval first.
2. **`packages/contracts`.** The first line of a module with schemas is `import './zod-setup.ts';`.
   - The input schema, with limits and `trim`. The limits are a constant that the texts and the form use too.
   - A separate, looser schema of the answer: fields, types, brands and time stamps, without the rules of the input (DEC-44).
   - The orders and filters of the list, and the table of endpoints with `defineEndpoints`. Each order exists in both directions, `name` and `-name`.
   - Permissions in `permission.ts`, problem codes in `error-code.ts`, and codes for new rules of a field in `field-error.ts`, used through `rejectWith`. The types then ask for a text for each code in both catalogues.
3. **`packages/domain`.** The rules as pure functions, with every branch tested. A gate asks for 100%.
4. **`packages/mock-api`.**
   - A new table needs four changes in `store.ts`: `Tables`, `rowSchemas`, `tableNames`, and `fill` in `createMemoryStore`. The types ask for all but `tableNames`; without that one, the browser has no table.
   - The seed in `seed.ts`, for each tenant, with ids from `seedIdBody`.
   - The handlers through `implement(endpoints, { … })`, passed on in `createMockApi`. The list uses `pageOf` from `paging.ts`, and a search compares texts as the uniqueness of a name does.
   - Raise `schemaVersion` in `apps/web/src/shared/api/mock/indexed-db-store.ts` and write the new hash into `indexed-db-store.test.ts`. The test covers the shape of every table and the seed, and prints the hash it expects.
   - Contract tests for validation, permissions, conflicts, paging, and the id of another tenant.
5. **`features/<name>/api`.** One key factory, and the options of each query and mutation. Each mutation says what it makes out of date (rule D3); an optimistic one takes back its own change only, because others can be on their way.
6. **`features/<name>/model`.** The parsers of the URL state, with `parseAsTrail` for the position and `tableSorting` for the order, default values, and what the form starts from.
7. **`features/<name>/components`.** List, detail and form, each from the Astryx template that doc 04 names. Loading, empty, no match, error and data; an old answer with a warning when it cannot be refreshed. Every screen takes `permissions` and asks `can()`. When the element with the focus goes away, the focus moves to a defined place (rule I5). Dialogs through `next/dynamic`, mounted from the start (DEC-45).
   - **A list page renders its header and filters on the server; only what depends on the URL or data sits inside `Suspense`.** The page file renders the screen directly. The screen calls `useUrlState` from `shared/list` and renders its `reader`, which holds the only `Suspense`. The title, the filters and the table are outside. Until the address is known, the filters are disabled, the query is not `enabled` and the table shows that it loads. With a title inside `Suspense`, the browser counts the title as painted late; with a table inside, React draws the table twice and in one piece (DEC-56).
   - **A field beside another one has a `width`.** Without it the font decides how wide it is, and the font of the tenant comes late. A field that then no longer fits, or fits again, moves everything below it.
   - **A form is `useRecordForm` and `RecordForm` from `shared/form`;** the feature adds the fields, the texts and what happens next. Biome rejects any other `<form>` (rule F5). What it gets without doing anything: the fields are closed until React has started, and a browser that sends the form by itself cannot write it into the URL. One attempt at a time, and *Cancel* waits for the answer. The focus goes to the first wrong field, or to the message. *Discard changes?* and *Load the latest version* ask first.
   - **What comes after an answer goes through `useFormVisit`,** as `visit.finish(() => router.push(…))`. A visitor can leave while the API answers, with the back button or the side bar. That counts from the press, also while the next page is still loading. Then nothing opens and the focus stays, and the form is new at the next visit. If that page does not come, the form goes on by itself, and after ten seconds it is a new one in any case (DEC-46). An edit page also passes on `newer`, the record as the API has it now, and the form takes it over as long as nothing was typed.
   - **A deletion is `DeleteDialog` with `useDeleteDialog` from `shared/delete`.** It has the same guarantees: one request until the page is left, no way to close it while the API answers, and `onDeleted` only for a visitor who is still there.
8. **`features/<name>/index.ts`.** Screens, nothing else.
9. **Routes.** The paths in `shared/lib/routes.ts`, and the entry in the navigation in `shared/shell/areas.ts`. A test compares both with the folders of `app`.
   - A page with data is in the route group `(data)` of its area, whose layout has `DataProvider` (DEC-45). Only the back office has that group. The first feature with data in another area adds `<area>/(data)/layout.tsx`, a copy of the one in `admin`.
   - A layout of the feature hands over only the message namespaces that its screens use, with `form` for a form.
   - A page sets its title without the name of the tenant. A page whose title comes with the data has `Suspense` around what needs the id. With an id in the path it needs `export const instant = false` (DEC-53). The landmark `main`, the padding, the breadcrumbs, `noindex` and the focus on the title come from the shell.
10. **Texts** in both catalogues. An argument with a new name, such as `{serial}`, needs a value in `values` and another one in `otherValues` of `shared/i18n/messages.test.ts`.
11. **Tests.** A test is worth keeping when it fails without the code it is about, so try that once.
    - Component tests, `*.test.tsx`, for the states and the main interactions, against the mock API. `TestApp` from `shared/testing` has every provider, `setMockBehaviour` makes the API slow or lets an endpoint fail, `toast` finds a message, and `expectAccessible` comes from `@gaffyard/ui/test/expect-accessible`. A screen that navigates needs `vi.mock('next/navigation', …)`, as in `locations-screen.test.tsx`.
    - An end-to-end journey in English and in Arabic, with axe in both modes. It uses `http://<tenant>.localhost:3300`, because a browser runs the service worker of the mock API on no other plain HTTP address.
12. **Gates.** Each new page is in these lists:
    - a budget in `tooling/lib/page-budgets.ts`, with a decision record, and the page in the list of `tooling/scripts.test.ts`;
    - the pictures: the page in `tooling/visual/settings.ts` (doc 05, section 8), and the new numbers of pictures in `tooling/lib/pictures.ts`, `tooling/lib/pictures.test.ts` and `tooling/scripts.test.ts`;
    - the Lighthouse gate, in `tooling/lib/lighthouse.ts` and `tooling/lib/gate-settings.ts`, when the page has its title in the HTML of the server. Otherwise an exception with a date in `tooling/lib/lighthouse-exceptions.ts` (DEC-56).

Reuse these and do not write them again:

| From | What |
|---|---|
| `shared/api` | `callApi`, `useErrorText`, `useErrorRetry` |
| `shared/form` | `useRecordForm`, `RecordForm`, `useFormVisit`, the inputs of `useAppForm`, `keepEntryFocus` and `endEntry` |
| `shared/delete` | `useDeleteDialog`, `DeleteDialog` |
| `shared/list` | `useUrlState`, `parseAsTrail`, `useCursorPages`, `useSettledView`, `tableSorting`, `useFocusAfterRemoval`, `useCountAnnouncement` |
| `shared/i18n` | `ClientMessages`, `usePageLocale`, `useTenantTimeZone` |
| `shared/lib` | `localePath` and `routes`, `focusTitle`, `useFocusAfterRetry`, `useFocusAfterReplacement`, `useVisitorPlace`, `useGoOn`, `useHydrated` |
| `shared/auth` | `can()` |
| `@gaffyard/ui` | `DataTable`, `PageHeader`, `ErrorState`, `LoadingState` |
| `packages/mock-api` | `pageOf`, `implement` |

Nothing in `features/locations` has to be copied. What a second feature will have in common with it beyond this list, such as a loader for the page of one record (`location-loader.tsx`), moves to `shared` when that feature is written and both uses are known.
