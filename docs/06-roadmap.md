# 06 — Roadmap

Milestones are ordered so that risk is retired first and every later milestone builds on proven patterns. Sizes are relative (S, M, L, XL), not dates. A milestone is finished only when its exit criteria are met; nothing is carried over silently.

## M0 — Foundation (M)

Purpose: prove the stack and put every quality gate in place before any feature exists.

1. **Done, with gaps listed:** run the spike list in doc 03 section 12 on throwaway branches; results in doc 07 section 6, decisions DEC-18 to DEC-30. Still open: a Vercel preview and the Lighthouse baseline.
2. Create the workspace: `apps/web`, `packages/{contracts,domain,ui}` (`mock-api` follows in PR 4), shared settings and gate scripts in `tooling/`, strict TypeScript, Biome, dependency-cruiser, knip, Vitest projects, Playwright, set up as in DEC-24 and DEC-27.
3. Install Astryx at one exact version; the StyleX loader (DEC-19) and the doctor gate (DEC-22); `astryx init` in `apps/web`; Claude Code plugin; `AGENTS.md` with project rules.
4. **Done:** brand theme extending neutral, the six other presets registered, light/dark/system through the pre-paint script (DEC-20), tenant resolved from the host, with `DEFAULT_TENANT` for unknown hosts, and its accent stylesheet from seed data (DEC-21), no first-paint flash for seeded tenants.
5. Four application shells from the shell templates, with navigation, breadcrumbs, mobile navigation and the command palette frame.
6. Locale routing for English and Arabic with correct direction; the `ar` catalog and an Arabic font (DEC-28); the route helper (DEC-26); formatters; pseudo-locale.
7. Mock sign-in with seeded users and a role switcher; `AuthPort`; `can()`; route gating in `proxy.ts`.
8. Mock API skeleton: the service-worker host with its start-failure state, and the Route Handler host for builds that select it (DEC-23), store, seed, per-record persistence, reset, latency and failure injection, contract-test harness.
9. `packages/ui` as an Astryx integration with its first components: `DataTable` composition, `PageHeader`, `Money`, `StatusBadge`, state components for loading, empty and error.
10. CI pipeline (doc 03 section 10) and PR template; security headers with the Content-Security-Policy in Report-Only mode (DEC-30); preview deployments, once the owner has authorised Vercel.
11. **Reference slice:** "Locations" in the back office — list with URL-driven filter, sort and pagination; create and edit form; delete with confirmation; all five states; permissions; both locales; all test layers. This slice is the pattern every later feature copies.

The work after the spikes is delivered as five PRs in this order, and one that was made alongside the last two:

| PR | Content | Items above |
|---|---|---|
| 1 | Workspace foundation and gates | 2, 3, 10, and from 9 the `packages/ui` integration skeleton and `Money` |
| 2 (done) | Themes, mode and tenant theming; the final route skeleton `[tenant]/[locale]`, moved here from PR 3 (DEC-34); size budgets (DEC-37) | 4, and the minimal tenant seed module it needs |
| 3 (done) | Internationalisation and right-to-left (DEC-38 to DEC-42) | 6, with the search for Latin letters on Arabic pages in place of a pseudo-locale (DEC-39) |
| 4 | Mock API, data layer and the Locations reference slice | 8 (the full mock API), 11 |
| Alongside 4 and 5 (done) | The other shared components (DEC-48) and visual regression (DEC-49 to DEC-51) | 9 |
| 5 | App shells, error pages and the Lighthouse gate (DEC-52 to DEC-56) | 5 |
| 6 | Mock sign-in | 7 |

What is not in PR 1, although item 10 names it or doc 03 section 10 lists it:

| Part | Where it lands |
|---|---|
| Bundle size budgets | Done in PR 2 (DEC-37) |
| Contract tests | PR 4 |
| Visual regression | Done in a PR of its own (DEC-49), for the home page, the 404 page and the components; PR 5 added operations. PR 4 adds its pages (doc 05, section 8) |
| Lighthouse budgets | Done in PR 5 (DEC-56), as a command and a job of its own |
| Preview deployments | As soon as the owner has authorised Vercel; not tied to a PR |
| Branch protection on `main` | The owner's repository setting |

PR 1 is a one-time exception to the size target of rule G3. The gates depend on each other, and each one is proven against real code, so a smaller PR would have merged gates that nothing had tested.

Risks for the next PRs:

- **Theme studio and tenant assets:** `X-Frame-Options: DENY` blocks an iframe preview in the theme studio. Fonts, logos and stylesheets of a tenant on another origin will violate the Content-Security-Policy once it is enforced.
- **PR 4, messages in client components:** they get their texts as props. If a form needs too many, a `NextIntlClientProvider` adds about 12.3 kB of JavaScript (DEC-39). Rendered by a server component, it inherits **all** messages, so always pass it only the namespace of the feature. It does not inherit `onError`, so set that too.
- **PR 4, validation messages:** those of Zod in `packages/contracts` are English. Map the code of an issue to a message key and never show `issue.message`. Decide in the same way how the `title` of a problem in `app/api` relates to rule I1.
- **PR 4, dates in the browser:** Astryx's `Timestamp` uses the time zone of the visitor unless it gets `timezoneID`. Pass the zone of the tenant, and the locale with its digits (DEC-40).
- **PR 4, budgets:** keep the query client out of the root layout. Each area has a budget of its own (DEC-52).
- **Every PR with a page:** add the page to `PagePath` and `routes` in `shared/lib/routes.ts`, to `navigation` in `shared/shell/areas.ts` with its text in both catalogues, and give its route a budget. The shell has the landmark `main` and the padding already. A page with a param that the build does not know needs `export const instant = false` (DEC-53).
- **PR 6, mock sign-in (item 7)** waits for PR 4, because the users, their roles and the session are data of the mock API, and the API takes the tenant and the permissions from the session. Nothing of it is in PR 5: the side bar says that nobody is signed in, and there is no `AuthPort`, because no component needs one yet (DEC-32). The steps:
  1. `contracts`: the schemas of the session and of the permission keys, and the endpoints to sign in, sign out and switch the account.
  2. `mock-api`: seeded users for each role of both tenants, the session in the store, and `401` and `403` in the handlers. The service worker cannot see an `httpOnly` cookie, so the session needs another carrier in this phase; decide which one.
  3. `shared/auth`: `AuthPort`, its mock adapter, `can()` and `<Can>`.
  4. The route group `(auth)` with a form in the shell of the storefront, and in the shells the name and the menu of the user in place of the sentence.
  5. The navigation takes the permission of each item from `areas.ts`; the proxy redirects a visitor without a session. The API stays the authority.

  Before the first signed-in page is merged, **all** of these must hold:

  1. No content of a user in static HTML or in a shared cache. The pages of the portal, operations and back office are prerendered today and sent with `s-maxage=2592000`, which is safe only while they hold nothing personal. What belongs to a user is rendered per request or fetched in the browser, with `private, no-store`. The redirects of the proxy have `no-store` too.
  2. `demoPermissions` of the Locations slice is replaced everywhere at once: in its four pages, in `mock-route.server.ts` and in `mock-worker.ts`.
  3. One central place handles a `401`.
  4. The query cache is emptied on sign-out and on a switch of the account.
  5. `returnTo` is accepted only as a path of the same site. `//host` and `/\host` are not.
  6. Server Actions have no root params, so tenant and locale are passed to them and validated there (DEC-38).
  7. The service worker and the proxy can both read the carrier of the session.
  8. The pages for signing in have budgets of their own.
- **Merge of the Locations slice (PR 4) and the shells (PR 5).** Whichever comes second does this:
  1. `LocationsFrame` gives up `role="main"` and its outer padding, which the shell has.
  2. Locations goes into `routes`, `navigation`, both catalogues, the budgets and the list of the pictures.
  3. The pages of `[locationId]` need `export const instant = false` (DEC-53). Think again about that setting for every page with a param before the first `orders/[id]`.
  4. Astryx's `LayerProvider` goes around the content of `WorkspaceShell`, because the slice shows toasts in four components.
  5. The data provider and the button that resets the demo data move into the layout of the back office and are loaded on demand. They never go into the shell of the storefront.
- **PR 5, Server Actions:** `getTranslations` does not work in them, because they have no root params (DEC-38). An action returns a code, or builds a translator from `intlConfig` with a validated locale.
- **PR 4, root files:** the proxy redirects `/mockServiceWorker.js` to `/en/mockServiceWorker.js`, so the worker will not start. Each file at the root must be left out of the matcher when it is added; the same holds for `robots.txt`, `sitemap.xml`, the web app manifest and `/.well-known/`. The API prefix is left out already.
- **PR 4, service worker file:** leave `/mockServiceWorker.js` out of the matcher with an exact match. The file is generated, so it needs an agreed exception in `biome.json`.
- **PR 4, tenant records:** the handlers never import the records in `packages/mock-api/src/tenants.ts`, which must not reach the browser (DEC-36). The server layout passes the record of the current tenant as a prop, and the browser builds the mock API from it, as in `createMockApi({ tenant })`.
- **PR 4 and PR 5, pictures:** a page in the list is compared for every site, mode and width: 36 new pictures for the two systems (doc 05, section 8). It needs a fixed clock and a fixed seed. A page behind sign-in needs a setup project in Playwright that saves the `storageState`, as a dependency of the project `visual`. `pictures:update` in `apps/web` runs with `--no-deps`, which would leave that project out, so change the command then.
- **PR 4, budgets of the table:** in a measurement in review, one page with `DataTable` in the build raised the JavaScript of the **home page** from 256.7 to 271.9 kB, because the bundler split the shared code in another way. Decide on the budget with the first list.
- **PR 4, imports:** `mock-api-allowed-imports` does not allow MSW and Faker. Allow them with a decision, or keep MSW in `apps/web`.
- **PR 4, paths:** the handlers match the prefix of the real API only, `/api/v1/`, so that `/api/tenant-theme/` still reaches the server. `app/api/[...path]` stays dynamic and answers with `no-store`.
- **PR 4, mock API:** MSW under the Content-Security-Policy is untested, and the policy has no report endpoint.
- **Storefront, structured data:** JSON-LD needs an inline script. Write one `JsonLd` component that escapes `<`, with an agreed exception of its own like that of DEC-35.
- **Lighthouse on runners of different speed: not needed while the fixed gate holds.** A slowdown that fits the runner was tried and rejected (DEC-56). If pages that are light enough still turn red on slow runners, two leads are open: one fixed machine, or a frozen copy of a real page as the benchmark, which first needs a new sample. In the first one, the slowdown at which such a page reaches a fixed blocking time was the best way to use it.
- **Clean-up of the Lighthouse gate after a signal.** SIGINT to the process of the gate alone leaves `next-server` running, any SIGINT leaves the folder of the browser's profile, and a kill runs no clean-up (DEC-56). The gate would have to handle SIGINT and SIGTERM.
- **A time limit for each run of the Lighthouse gate.** A browser that is frozen holds the gate until the time limit of the job, and nothing says which page it was (DEC-56).
- **Vercel previews:** the project must expose the system environment variables, and `VERCEL_URL` does not work with standard deployment protection.

The Locations slice is complete only after PR 5, which adds the back-office shell it lives in, and PR 6, which adds the signed-in roles its permissions are checked against.

Exit criteria: every CI gate is green on the reference slice; spike results recorded; bundle and Lighthouse baselines stored as budgets; a new contributor (or agent) can build a second CRUD slice by following the docs alone.

## M1 — Domain core (L)

Purpose: the contract and the business rules, with no screens.

1. Contracts for catalog, stock, customers, documents, quotes, orders, allocations, pick lists, invoices, payments, deposits, incidents, repairs, permissions.
2. `domain`: money, chargeable days and billing factors, pricing, availability (buffers, kits, holds, overbooking policy, shortages), all state machines with guards, release rules, permission evaluation.
3. Mock handlers for every endpoint, enforcing the same rules.
4. Seed: two demo tenants with different currency, time zone, default locale, theme and pricing rules; a realistic catalog, customers and a spread of orders in every state.
5. Scenario tests: shortage and its three resolutions, virtual and fixed kits, late return collision, hold expiry, overdue inspection block, deposit expiry, waiver vs COI.

Exit criteria: 100 % branch coverage in `domain`; every handler response passes contract tests; scenario tests green; contract reviewed and frozen at `v1` (changes after this are versioned).

## M2 — Walking skeleton (M)

Purpose: one thin journey through all four applications to prove they connect.

Browse catalog → add to gear list → submit request → staff builds and sends quote → customer accepts → order confirmed → prep and allocate → check-out → check-in → invoice issued → payment recorded.

Each step has the minimum screen needed, built from its template, with real states and permissions.

Exit criteria: one end-to-end test covers the whole journey in both locales; demo deployable.

## M3 — Storefront (L)

Home and collections, catalog with filters and search, model and kit detail with live availability, comparison, gear list with price preview, booking flow with insurance step and deposit, custom quote request, help centre, sign-in and sign-up flows.

Exit criteria: storefront budgets met on a phone profile; accessibility pass; visual baselines across all seven theme presets.

## M4 — Customer portal (L)

Home, productions, quotes with revisions and e-signature, orders with timeline and requests (extend, early return, prep-bay booking), invoices and payments, documents with COI checklist, saved lists, messages, team and settings.

Exit criteria: every customer role verified by tests against the permission matrix; document expiry and order-blocking behaviour demonstrated.

## M5 — Ops console (XL, in five parts)

| Part | Content |
|---|---|
| 5a | Today board; quotes and orders builder with conflict detection, alternatives, sub-rental cover, revisions; pipeline board; saved table views |
| 5b | Pick lists; prep with scan-to-allocate; check-out with release checklist, signature, photos; check-in with condition and missing-item handling; phone and tablet layouts |
| 5c | Inventory (models, assets, bulk, kits, accessory rules, locations, transfers, stock take); **availability timeline** |
| 5d | Inspections, quarantine, repair tickets; incident console with pinned photo notes and costing |
| 5e | Customers, credit terms, verification queue; suppliers and sub-rentals; messaging inbox |

Exit criteria per part: its journeys covered end to end; tables virtualised and within performance budgets with the large seed (10,000 assets, 5,000 orders); 5b usable one-handed on a phone.

## M6 — Back office (L)

Dashboards (overview, funnel, comparison, mix, utilisation scorecard, targets), billing (invoices, credit notes, payments, deposits, tax), pricing rules with a live calculator, catalog management with rich text, staff and the permission matrix, locations and policies, templates, theme studio, audit log, onboarding wizard.

Exit criteria: every figure on a dashboard reconciles with the seeded data in a test; a role edit takes effect across all four applications.

## M7 — Cross-cutting and hardening (M)

The milestone starts with the upgrade of Astryx to the then-current release, with codemods, as a rehearsal (DEC-31); everything after it is audited on the upgraded version. The Content-Security-Policy decision (DEC-30) is made before the milestone starts.

Gear advisor with the mock model adapter, notifications, command palette actions, keyboard shortcuts; then a full accessibility audit with screen readers, a right-to-left audit, performance pass, error-path review with failure injection, visual baseline review, documentation pass, and a polished demo for both tenants.

Exit criteria: no open accessibility or right-to-left defects above minor; budgets met on every route group; the Astryx doctor gate green; the project runs the latest stable Astryx as of the start of M7.

## M8 — Server phase (outline only; planned in detail when M2 is done)

Choose the backend stack; implement `contracts` with `domain`; database and migrations; real authentication and sessions; payments with provider-hosted card fields; file storage and virus scanning; email and SMS; realtime events; identity verification; the advisor on a real model; platform console and tenant billing; security review and penetration test; observability; data import from existing tools.

The front end changes in these places only:

- the adapters behind the ports;
- server prefetch on storefront routes;
- the source of the tenant records, from seed data to the server (DEC-21): `shared/tenant/tenants.server.ts`, which supplies the host map, the prerendered tenants, the stylesheet settings and the site URL of a tenant, and `env.schema.ts`, which checks `DEFAULT_TENANT`;
- removal of the mock worker from production builds.

Exit criteria fixed so far:

- An edited tenant accent renders without a flash (DEC-21).
- In production, an unknown host gets a 404 and not the default tenant (DEC-34).

To decide there: whether tenants are prerendered, because the build publishes the slugs of those that are (DEC-34).

## Sequencing notes

- M3 to M6 can overlap once M2 is done, because features do not import each other (rule A3) and the contract is frozen.
- The availability timeline (5c) is the largest custom component; a design spike for it runs during M1 so the engine and the view are shaped together.
- Astryx is upgraded at the start of every milestone and only then, security fixes excepted (DEC-31).
- The React Compiler skip check runs at each milestone exit (rule P7).
