# 06 — Roadmap

Milestones are ordered so that risk is retired first and every later milestone builds on proven patterns. Sizes are relative (S, M, L, XL), not dates. A milestone is finished only when its exit criteria are met; nothing is carried over silently.

## M0 — Foundation (M)

Purpose: prove the stack and put every quality gate in place before any feature exists.

1. **Done, with gaps listed:** run the spike list in doc 03 section 12 on throwaway branches; results in doc 07 section 6, decisions DEC-18 to DEC-30. Still open: a Vercel preview and the Lighthouse baseline.
2. Create the workspace: `apps/web`, `packages/{contracts,domain,ui}` (`mock-api` followed in PR 2 and PR 4), shared settings and gate scripts in `tooling/`, strict TypeScript, Biome, dependency-cruiser, knip, Vitest projects, Playwright, set up as in DEC-24 and DEC-27.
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
| 4 (in review) | Mock API, data layer and the Locations reference slice (DEC-43 to DEC-47) | 8 (the full mock API), 11 |
| Alongside 4 and 5 (done) | The other shared components (DEC-48) and visual regression (DEC-49 to DEC-51) | 9 |
| 5 | App shells, error pages and the Lighthouse gate (DEC-52 to DEC-56) | 5 |
| 6 | Mock sign-in | 7 |

What is not in PR 1, although item 10 names it or doc 03 section 10 lists it:

| Part | Where it lands |
|---|---|
| Bundle size budgets | Done in PR 2 (DEC-37) |
| Contract tests | Done in PR 4 (DEC-43) |
| Visual regression | Done in a PR of its own (DEC-49), for the home page, the 404 page and the components; PR 5 added operations, PR 4 the list and the form of the Locations (doc 05, section 8) |
| Lighthouse budgets | Done in PR 5 (DEC-56), as a command and a job of its own |
| Preview deployments | As soon as the owner has authorised Vercel; not tied to a PR |
| Branch protection on `main` | The owner's repository setting |

PR 1 is a one-time exception to the size target of rule G3. The gates depend on each other, and each one is proven against real code, so a smaller PR would have merged gates that nothing had tested.

Risks for the next PRs:

- **Theme studio and tenant assets:** `X-Frame-Options: DENY` blocks an iframe preview in the theme studio. Fonts, logos and stylesheets of a tenant on another origin will violate the Content-Security-Policy once it is enforced.
- **Files at the root:** the proxy redirects `/robots.txt` to `/en/robots.txt`. Each file at the root must be left out of its matcher by an exact match when it is added: `robots.txt`, `sitemap.xml`, the web app manifest and `/.well-known/`. `/mockServiceWorker.js` is left out already.
- **PR 4, mock API:** the Route Handler host lets anyone write until it has a session, so no build with it may be public before (DEC-43).
- **Every PR with a page:** add the page to `PagePath` and `routes` in `shared/lib/routes.ts`, to `navigation` in `shared/shell/areas.ts` with its text in both catalogues, and give its route a budget. The shell has the landmark `main` and the padding already. A page with a param that the build does not know needs `export const instant = false` (DEC-53).
- **PR 6, mock sign-in (item 7)** waits for PR 4, because the users, their roles and the session are data of the mock API, and the API takes the tenant and the permissions from the session. Nothing of it is in PR 5: the side bar says that nobody is signed in, and there is no `AuthPort`, because no component needs one yet (DEC-32). The steps:
  1. `contracts`: the kinds of user and their roles. There are no endpoints to sign in and out before M8, because the browser writes the mock session (DEC-59).
  2. `mock-api`: seeded users for each role of both tenants, and `401` and `403` in the handlers. The service worker cannot see an `httpOnly` cookie, so the session is only in a cookie that the browser writes, and not in the store (DEC-59).
  3. `shared/auth`: `AuthPort`, its mock adapter, `can()` and `<Can>`.
  4. The route group `(auth)` with a form in a frame of its own, without the shell of the storefront (DEC-59), and in the shells the name and the menu of the user in place of the sentence.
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
- **PR 5, Server Actions:** `getTranslations` does not work in them, because they have no root params (DEC-38). An action returns a code, or builds a translator from `intlConfig` with a validated locale.
- **Pictures:** a page in the list is compared for every site, mode and width: 36 new pictures for the two systems (doc 05, section 8). It needs a fixed clock and a fixed seed. A page behind sign-in needs a setup project in Playwright that saves the `storageState`, as a dependency of the project `visual`. `pictures:update` in `apps/web` runs with `--no-deps`, which would leave that project out, so change the command then.
- **Storefront, structured data:** JSON-LD needs an inline script. Write one `JsonLd` component that escapes `<`, with an agreed exception of its own like that of DEC-35.
- **Lighthouse on runners of different speed: not needed while the fixed gate holds.** A slowdown that fits the runner was tried and rejected (DEC-56). If pages that are light enough still turn red on slow runners, two leads are open: one fixed machine, or a frozen copy of a real page as the benchmark, which first needs a new sample. In the first one, the slowdown at which such a page reaches a fixed blocking time was the best way to use it.
- **Clean-up of the Lighthouse gate after a signal.** SIGINT to the process of the gate alone leaves `next-server` running, any SIGINT leaves the folder of the browser's profile, and a kill runs no clean-up (DEC-56). The gate would have to handle SIGINT and SIGTERM.
- **A time limit for each run of the Lighthouse gate.** A browser that is frozen holds the gate until the time limit of the job, and nothing says which page it was (DEC-56).
- **Vercel previews:** the project must expose the system environment variables, and `VERCEL_URL` does not work with standard deployment protection.

The Locations slice lives in the back-office shell of PR 5. It is complete only after PR 6, which adds the signed-in roles its permissions are checked against.

Exit criteria: every CI gate is green on the reference slice; spike results recorded; bundle and Lighthouse baselines stored as budgets; a new contributor (or agent) can build a second CRUD slice by following the docs alone.

### Follow-ups of the Locations slice

Done in PR 4 with the shell: `LocationsFrame` is gone, the data provider and the reset button are in the back office (DEC-45), and *Try again* does not lose the focus (DEC-46).

Also done there: what a second feature has in common with the slice is in `shared/form`, `shared/delete`, `shared/list` and `packages/mock-api/src/paging.ts` (DEC-46), and the title of a list is in the HTML of the server (DEC-56).

Not in PR 4, and due before the first command that changes two records: `Store.change` over several tables in one transaction.

**Preconditions of the feature work in M1.** Each needs a decision or a change before the first feature that depends on it:

- **Shell weight: the first item before the feature work of M1.** The shell of the staff areas alone is about 1.5 seconds of work for the main thread on the slowest computers of CI. That is why the list and the form of the Locations have an exception from the Lighthouse gate, for the blocking time and the performance score, **until 2027-03-31** (DEC-56). From 2027-04-01 the gate fails for them again.
  - **What it would take:** the goal is a quarter less work on these pages, which is the estimate of 20 to 23% with some margin. If all of it comes from the shell, the shell has to lose about 45% of its work for the form and 55% for the list.
  - **What is known to help:** a lighter shell than `AppShell`; a build for each area (next item); not starting the side bar that a phone hides; and `SideNav` without `Resizable` (both below). None of them is known to be enough alone.
  - **When the exception goes:** after the lighter shell is merged and the three pages pass in a measurement run on an AMD EPYC 7763 or a computer with a lower index. No gate notices this, so a person has to do it.
- **Separate storefront build: a decision before the feature work of M1 starts.** The storefront grows with features of the back office, because the bundler keeps every export of a shared module that any page uses. Alone it has 304.1 kB, in the shared build 348.5: 44 kB, 11 of them from the pages of the Locations. The work areas alone have 413.5 kB, and 568.8 with the list. No option of the bundler helps, and neither does webpack (DEC-45). To compare: a build for each area with Next.js's multi-zones, imports for each area, and a gap report to Astryx about exports without side effects. A lighter shell without `AppShell` has 298.9 kB, but no drawer on phones (DEC-52).
- **Idempotency keys.** Doc 03, section 4, asks for an `Idempotency-Key` on payment, stock and status changes, and nothing sends or reads one yet. It belongs in `Endpoint` and `callApi`. Until then, a create that ran into the time limit may exist although the page says that it was not saved.
- **Arabic letters in a search.** "ابوظبي" does not find "أبوظبي", because the forms of alef, and others such as ة and ه, count as different letters. The search needs one form for them. Whether two names that differ only in this are the same name is a decision of its own.
- **A sign that a page is on its way.** On a slow phone nothing happens for about 3.5 seconds after a tap on a link of the shell (DEC-54).
- **A question of our own before a link takes unsaved changes away.** Today only *Cancel*, *Load the latest version* and the browser ask. `Link` of Next.js has `onNavigate`, whose `preventDefault()` stops the navigation, so our link components could ask too. Back and Forward stay without a question, because Next.js has no hook for them (DEC-46).
- **Messages that are compiled in the build.** next-intl sends its parser for messages to the browser, 7.5 kB.
- **The demo locations of all tenants are in a script for the browser.** `createSeed` takes one tenant, but its module has the names of all, such as "Burbank Main", and the worker host of the mock API imports it. The demo users are kept out in another way (DEC-59).
- **The accent of Sahra is too weak on a card in dark:** 2.79:1, where WCAG 1.4.11 asks for 3:1. It is the fill of a chosen radio button or checkbox and the outline of the field with the focus. `themePalette` of Astryx keeps the accent `#0f766e` as it is in dark: that is enough on the page (3.13:1) but not on the lighter card of the preset `stone`. It is not known for other accents and presets. The test of the control outlines leaves these states out until then. A pull request of its own, with new pictures of Sahra.
- **Our own outline of controls in the brand theme goes** when the installed `theme-neutral` has the values of `gaffyardTheme.ts`, or darker ones in light and lighter ones in dark. meta/astryx#15167 brings the same values and is not released. It also gives a text field with a placeholder a weaker outline again, below 3:1, so the test of the control outlines has to pass without the override first.
- **The error page inside a shell cuts off its button at 320 px** at Sahra in Arabic: 5.0 px of the text are missing at 320 px, 3.2 at 325 and 1.3 at 330; from 335 px on it fits. English is not cut off. It should be fixed soon, because rule I4 asks for WCAG 2.2 AA, and criterion 1.4.10 (reflow) is about a width of 320 px. In the frame for signing in the page is compact, which solves it there (DEC-59). The four areas need the same, with new pictures if one shows it.
- **Without JavaScript nothing says so.** The form for signing in stays disabled, and no page of the app has a `<noscript>`. A decision for the whole app.
- **Zod in the browser** is 32.9 kB on every page with data. `jitless` does not make it smaller. It is also much of the longest task when such a page starts. On the slow kinds of computer, which CI gave to 14 of 32 jobs, the list and the form of the Locations are over the limit for the blocking time, which an exception allows for now. Loading it with the first request was built and measured: 20% less blocking time for the list and 3% for the form, but the rows in Arabic came 0.3 seconds later, so it was not kept (DEC-56). With the real server, the 96 kB of the mock API are gone, and it is worth another look.
- **The top bar of a phone comes late in the staff areas.** Operations and back office have no top bar on a wide screen, so the HTML of the server has none, for a phone neither. The side bar is in that HTML and hidden by CSS. When React starts, `AppShell` removes the side bar and adds a bar of 48 px with the button of the drawer, which pushes the page down. That is the whole layout shift of 0.058. The portal has a bar from the start and shifts by 0.005. Starting the hidden side bar costs about 9% of the work of a page that is only the shell, and next to nothing on the list (DEC-56). To do in a small pull request of its own after PR 4, because it changes every page of the staff areas: room for the 48 px on narrow screens from the start, which should take the whole shift away. A `TopNav` for them, as in the portal, is the other way. No way out is `mobileNav.defaultIsMobile`: the pages are made in the build, one for every width, and with it the wide screens jump by 0.20 to 0.22.
- **`SideNav` brings the code for changing its width,** which no area uses: 26 of the 103 kB of `AppShell` and `SideNav` bundled alone, with the animations it needs.
- **`TimeInput` of Astryx** always loads its picker for touch: `BottomSheet` 19.5 kB and gestures 25.6 kB on the page with the form. A finding to validate (rule U10).

Due with sign-in (PR 6):

- **Two tabs share one session,** because it is one cookie. Somebody who signs in as another user in one tab changes the user of the other.
- **`demo-session-only-from-auth` does not list `src/proxy.ts`,** which will need the session. The rule and its fixtures change together with the proxy.
- **The pages of the back office can be kept by a shared cache today** (`s-maxage`), because they hold no data. With a session they must become private and dynamic.
- Sign-in replaces `demoPermissions` in the four pages, in `mock-worker.ts` and in `mock-route.server.ts`, all at once. It handles `401`, and clears the query cache when somebody signs out.

## M1 — Domain core (L)

Purpose: the contract and the business rules, with no screens.

1. Contracts for catalog, stock, customers, documents, quotes, orders, allocations, pick lists, invoices, payments, deposits, incidents, repairs, permissions.
2. `domain`: money, chargeable days and billing factors, pricing, availability (buffers, kits, holds, overbooking policy, shortages), all state machines with guards, release rules, permission evaluation.
3. Mock handlers for every endpoint, enforcing the same rules.
4. Seed: two demo tenants with different currency, time zone, default locale, theme and pricing rules; a realistic catalog, customers and a spread of orders in every state.
5. Scenario tests: shortage and its three resolutions, virtual and fixed kits, late return collision, hold expiry, overdue inspection block, deposit expiry, waiver vs COI.

Exit criteria: 100 % branch coverage in `domain`; every handler response passes contract tests; scenario tests green; contract reviewed and frozen at `v1` (changes after this are versioned).

Follow-ups of M1:

- **Zone data on the server, before the first real tenant.** The zones in Node.js are as old as its ICU data, and a browser can have newer ones (DEC-58). An order in a zone whose rules have changed would then be an hour off between the two. Decide how the server stays current: a newer Node.js, or `NODE_ICU_DATA` with a full set of data.
- **Records to windows, with the availability endpoints.** Doc 02 lists what a caller of the availability functions must ensure. One function in `packages/domain` turns orders, holds, assets, transfers and sub-rentals into units and windows, so that no handler does it by hand.
- **The warning about changing units, with the shortage resolutions.** It is often there although nobody has to change. The code counts the units that stay for the whole time, and takes the other bookings off them, also a booking that another unit could serve. Two examples, each with 1 unit asked for the whole week, 1 available and 0 free for all the time. The house has A and B, B goes to another location on Thursday, and another booking is over on Tuesday: it can have B. The house has 1 unit, and another booking is covered by a supplier's unit: the house's own can stay with one rental. In random stocks more than half of the warnings were of this kind. The exact answer has to share out the units among all bookings. For a sub-rental that is tied to the booking that it covers, it is enough to leave both out of the count.
- **Codes of a stock decision, with the endpoint that confirms orders.** The reasons and warnings of `overbooking.ts` then move to `packages/contracts`, and `domain` takes the type from there, as it does with `Weekday`.
- **Long periods, with the timeline.** To name the causes of each lowest part takes the number of parts times the number of windows. Asked about 5,000 bookings of one model at once, that follow each other without a gap, it takes about 50 ms, and about 200 to 240 ms for 10,000. For 5,000 repairs of one asset it takes 130 to 150 ms. Five days out of the same windows take 2 ms at most. These are medians on a laptop. Measure again with the timeline's real periods before choosing another data structure.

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

The form for signing in needs one thing that the mock cannot show: a real request takes time, and its answer can come after the visitor has left the page. It must not take them anywhere then, as DEC-46 asks of every form.

What the server must honour, because the front end relies on it and the mock already does it (DEC-44):

- A list is sorted in the alphabet of the tenant, with numbers in a name by their value, and then by the id.
- A cursor is bound to its list. With another order, search or filter the answer is `400 invalid_cursor`, never a page of something else.
- **The cursors of the real server are opaque.** Those of the mock are the sort value and the id in base64, which anyone can read in the address, in the history and in a log. That is harmless for a location and a leak for a list of customers.
- `limit` is 1 to 100, and 25 without one. A parameter that is there twice gives `400 invalid_request`.
- The permission is checked first: `403 forbidden` comes before a complaint about the input and before `404`, so nobody learns what exists.
- `filter[search]` finds a part of the name or of the city; case, the form of the letters and spaces do not count, as for the uniqueness of a name. `filter[openOn]` is a day of the week and finds the locations with opening hours on it.
- `total` is optional. The client shows a count with it and never decides by it (DEC-44).
- A malformed id gives `400 invalid_request`; an unknown one, or one of another tenant, gives `404`.
- Invalid input gives `422 validation_failed` with `fieldErrors` under dotted paths, such as `address.city`, and the codes of `field-error.ts`.
- `version` is in the body of a `PUT` and in the query of a `DELETE`. An old one gives `409 version_conflict`, also when the name is taken as well.
- A name that is in use gives `409 location_name_taken` with `fieldErrors.name` and the code `taken`. Deleting the only location gives `409 last_location`.
- `PUT` replaces the whole record. A key of the body that the contract does not know is dropped without a word.
- A path or a method that does not exist gives `404 route_not_found`. The mock does not send `405` with `Allow`: that needs a code in the contract and a text for it, and no client asks for a method that is not in the table. The server may send it.
- Every answer has `Cache-Control: no-store`, and every problem a `correlationId`, which is also in the log.
- A body of more than 100,000 bytes gives `413 payload_too_large`, and one that is not `application/json` gives `415 unsupported_media_type`.
- `401` and `429` use the codes `unauthenticated` and `rate_limited`. No new value of an enum in an answer without a fallback in the schema first.
- Failures on purpose (`gy-mock-behaviour`) exist in the mock only.

How the mock worker goes away. A browser keeps a registered worker, also when no page asks for it any more:

1. For a period, `/mockServiceWorker.js` is a script that unregisters itself and reloads nothing. It is served with `no-store`.
2. In the same period, the app deletes the databases `gy-mock-*` and the key `gy-mock-behaviour`.
3. Then the file, its exception in the proxy and the entries in the fixed lists are removed.

Exit criteria fixed so far:

- An edited tenant accent renders without a flash (DEC-21).
- In production, an unknown host gets a 404 and not the default tenant (DEC-34).
- An unknown id is a page with status 404 where the server can know it, or DEC-46 says why not.

To decide there: whether tenants are prerendered, because the build publishes the slugs of those that are (DEC-34).

## Sequencing notes

- M3 to M6 can overlap once M2 is done, because features do not import each other (rule A3) and the contract is frozen.
- The availability timeline (5c) is the largest custom component; a design spike for it runs during M1 so the engine and the view are shaped together.
- Astryx is upgraded at the start of every milestone and only then, security fixes excepted (DEC-31).
- The React Compiler skip check runs at each milestone exit (rule P7).
