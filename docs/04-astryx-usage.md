# 04 — Astryx usage plan

How this project uses Astryx, feature by feature. Facts here were read from `meta/astryx` at commit `247afec` (2026-12-25, release 0.7.35). The M0 spikes then ran the CLI, the themes and the integration package at the same release; their results are in doc 07 section 6. The project is on 0.7.36 since the start of M1; what that changed is in DEC-31.

## 1. Packages and version policy

| Package | Use | Channel |
|---|---|---|
| `@astryxdesign/core` | All UI primitives, layout, hooks, i18n, theme runtime | stable, pinned exactly |
| `@astryxdesign/cli` | Docs, templates, themes, doctor, codemods (dev dependency) | stable, same exact version as core |
| `@astryxdesign/theme-neutral` | Base theme the Gaffyard brand theme extends | stable, same exact version |
| `@astryxdesign/theme-{stone,matcha,butter,chocolate,gothic,y2k}` | Tenant brand presets | stable, same exact version |
| `@astryxdesign/richtext` | Rich text editor and viewer (Lexical) | stable, same exact version |
| `@stylexjs/stylex` | Peer dependency of core; also the project's own layout styles | 0.19.2, pinned exactly |
| `@astryxdesign/charts`, `vega`, `lab`, `react-native` | Not used in production code while canary-only | revisit each release |

Rules:

- Every `@astryxdesign/*` package is pinned to one exact version and upgraded together in one PR, followed by `astryx upgrade --from <old> --apply`. The upgrade happens at the start of every milestone and only then, security fixes excepted (DEC-31).
- pnpm's release-age delay (one day) also applies to Astryx. When an upgrade is adopted sooner, `minimumReleaseAgeExclude` lists each `@astryxdesign/*` package with its exact version, never the scope, and the entries are removed at the next upgrade. A gate checks that all Astryx packages have the same version.
- The CLI is always invoked as `pnpm exec astryx …` (DEC-27), from a package that depends on Astryx, such as `apps/web`; from the workspace root it does not find the project's components. The unscoped `astryx` npm name is an unrelated package.

## 2. How Astryx is consumed

- **Prebuilt CSS, not a source build.** A page loads two things (DEC-36):
  - `globals.css` imports `@astryxdesign/core/reset.css`, then `@astryxdesign/core/astryx.css`, then the `fonts.css` of the seven stock themes, and holds the `@stylex;` directive. It imports nothing else. A browser downloads a font file only when a page uses it.
  - The stylesheet of the tenant has the complete theme: the preset recoloured with the tenant's accent.
- **`astryx-themes.ts` is a register, not an entry point.** `astryx theme add` generates it, and it imports the CSS of every registered theme, so nothing in the app may import it. A unit test keeps it equal to the presets the app uses.
- **The cascade is set by layers:** `reset` < `astryx-base` < `astryx-theme` < the project's own StyleX layers.
- **The brand theme brings no fonts of its own;** its font comes from `neutral`. The Arabic font comes from `gothic` (DEC-41).
- **The project's own styles use StyleX.** They are compiled by the project's own small Turbopack loader plus `@stylexjs/postcss-plugin`, with no Babel config file (DEC-19; settings in doc 03 section 11). Fallback: the setup in Astryx's `apps/example-nextjs-stylex`, a `babel.config.js` plus the PostCSS plugin. Both use `useCSSLayers.before: ['reset','astryx-base','astryx-theme']` so product styles always win without `!important`.
- **The project's class names use the prefix `gy`.** Astryx's prebuilt classes use StyleX's default prefix; with the same prefix, one app style silently recoloured an unrelated Astryx component in the spike (rule U15).
- **Why StyleX is required, not optional:** 17 of the 58 page templates (kanban board, most dashboard variants, most table variants, settings dialog, editors) call `stylex.create`, which throws without the compiler; the spike confirmed that `next build` then fails.
- **No Tailwind, no CSS modules, no global CSS beyond the exceptions in rule U5** (DEC-18).
- **Doctor runs behind a gate script** (DEC-22). `astryx doctor --built` warns on raw elements, raw icons and custom styles but exits 0 on warnings, and it always reports `built-astryx-purity` for `stylex.create` and for the `globals.css` import. The gate accepts those two and fails on everything else. Doctor does not detect hex or px literals; lint does (rule U4).
- **Imports use per-component entries** (`@astryxdesign/core/Button`), never the package root, so Server Components do not pull every client component.
- A source build (`@astryxdesign/build`, `withAstryx()`) is only adopted if a component is swizzled. Swizzling needs a written decision (see doc 05).

## 3. Theming

| Need | Astryx mechanism |
|---|---|
| Product brand theme | `defineTheme({extends: neutralTheme, …})` in `src/themes/gaffyard/`, built with `pnpm themes:build`, registered with `astryx theme add`. The built files are committed, and `pnpm check` fails when they are out of date |
| Tenant picks a look | The brand theme and six of the seven stock themes are presets; `shared/theme/preset-themes.ts` maps preset → theme on the server. The seventh, `gothic`, has no light version and cannot be chosen until the mode of a tenant can be fixed (DEC-36) |
| Tenant brand colour | `themePalette({accent, recipe: 'astryx-oklch-v2'})` from `@astryxdesign/core/palette`, applied to the preset on the server and linked in `<head>` as a stylesheet with a hashed URL (DEC-36); until M8, an accent edited in the theme studio is applied at runtime after hydration instead (DEC-21); the recipe is pinned so shades stay stable across upgrades |
| Light / dark / system | `<Theme mode>`; the choice is stored in a cookie, a pre-paint script sets the attributes of `<html>` from it, and `Theme` stays on "system" and follows them; a layout effect puts them back after it (DEC-20, DEC-35). The switch is a `RadioList` |
| Dark sidebar inside a light app, storefront vs console | Nested `<Theme>` providers |
| Compact warehouse screens vs roomy storefront | Density as a theme change (`--spacing-*`, `--size-element-*`), never per-page overrides |
| Restyling one kind of part (side nav item, form gap) | The theme's `components` section, never props or styles on one page |
| Theme studio screen for tenant admins | `theme-showcase` template with live preview |

## 4. Internationalisation

- Astryx component strings: `InternationalizationProvider` from `@astryxdesign/core/i18n` with the shipped locale catalogs. The Arabic catalog ships as `ar-SA` and is registered under the project's locale key, `messages={{ ar: arSA }}`; registered as `ar-SA` with locale `ar`, it silently falls back to English (DEC-28). It is a script of its own, which only Arabic pages load. In 0.7.36 it lacks 15 of the 723 messages, which Astryx would show in English without a warning. They are in `shared/i18n/arabic-astryx-overrides.ts`; a unit test compares the catalogues, so an upgrade shows which to add or drop.
- Direction: Astryx derives `rtl` from the locale and mirrors layout, icons, arrow keys and overlay sides once `<html dir>` matches. `lang` and `dir` are set on `<html>` on the server.
- Two things do not follow the locale by themselves (DEC-28). The fonts of the presets have no Arabic letters, so the theme of a tenant gets the Arabic font Fustat in every font stack but that of code when the page is Arabic (DEC-41). Recharts does not mirror, so the chart wrapper owns right-to-left.
- Product copy comes from the project's own catalogues through next-intl (doc 03); the two systems share one locale value. A server component reads the text with `getTranslations` and passes it to a client component as a prop (DEC-39).
- The locale value for `Intl` names its digits, `ar-u-nu-latn` (DEC-40). Use `locales[locale].format`, never the bare locale.
- The icon of an external link is not mirrored: in Arabic it stands on the left of the text and still points to the top right. A finding to validate (rule U10).
- Astryx's components take no `lang` prop. Text in another language, such as the name of a language, goes into `<bdi lang>`.
- Launch locales: English and Arabic. Arabic also does the work of a pseudo-locale for hard-coded strings: a test looks for Latin letters on Arabic pages. A pseudo-locale with longer texts, to find truncation, does not exist yet.

## 5. Template map

Every page starts from `astryx build "<what the page is for>"` and `astryx template <name> <path>`; the frame, gaps and padding of the template are kept and the content replaced. Inline styles in a template are replaced when it is added, because the doctor gate rejects them (`dashboard` has three). The intended starting template for each screen:

### Shells and entry

| Template | Screen |
|---|---|
| `shell-top-nav` | Storefront shell |
| `shell-nav` | Customer portal shell |
| `shell-side-nav` | Ops console and back-office shells |
| `login-split` | Customer sign-in and sign-up |
| `login-sso` | Staff sign-in for tenants with single sign-on |
| `login-card` | Invite acceptance, password reset, re-authentication |
| `login` | The demo's sign-in page and its frame (DEC-59); platform console sign-in (deferred to M8 with that console) |
| `blank` | Base for fully custom screens (availability planner) |

### Storefront

| Template | Screen |
|---|---|
| `gallery-hero`, `centered-hero` | Home, campaign landing pages |
| `product-gallery` | Catalog with filters |
| `classic-gallery`, `mixed-gallery`, `side-gallery` | Category, brand and kit collections |
| `product-detail` | Gear detail with availability for chosen dates |
| `course-detail` | Kit / package detail (contents listed in sections) |
| `table-comparison` | Compare models |
| `checkout-wizard` | Booking: dates → fulfilment → insurance → review → deposit |
| `payment-form` | Deposit and invoice payment |
| `contact-form` | Custom quote request |
| `documentation`, `documentation-design` | Help centre, rental policies |
| `ai-chat-landing`, `ai-chat` | Gear advisor |

### Customer portal

| Template | Screen |
|---|---|
| `dashboard-progress` | Portal home: upcoming pickups, returns due, open quotes |
| `table-page` | Quotes, orders, invoices |
| `work-item-detail` | Order detail with timeline and messages |
| `table-collapsible` | Invoice with grouped lines |
| `file-explorer` | Documents: insurance certificates, IDs, contracts |
| `library` | Saved gear lists |
| `messaging-shell` | Conversation with the rental desk |
| `settings` | Account, team and notification settings |
| `form-wizard-dialog` | Add production, invite team member |

### Ops console

| Template | Screen |
|---|---|
| `dashboard-alert-rail` | Today: pickups, returns, late items, shortages |
| `kanban-board` | Order pipeline; service tickets |
| `table-filter` | Assets and orders with structured search |
| `table-tree` | Kits and their components |
| `table-grouped` | Pick list grouped by category or case |
| `table-inbox` | Message inbox; document verification queue |
| `detail-page` | Asset detail, customer account |
| `form-wizard-inline` | Check-out at the desk |
| `form-wizard` | Check-in and inspection |
| `incident-console` | Damage and loss incidents |
| `form-two-column` | Create and edit model, asset, customer |

### Back office

| Template | Screen |
|---|---|
| `dashboard` | Business overview |
| `dashboard-cohort-funnel` | Quote → order conversion |
| `dashboard-comparison` | Period-over-period revenue |
| `dashboard-composition` | Revenue mix by category |
| `dashboard-scorecard` | Asset utilisation and return on investment |
| `table` | Reference lists: locations, tax rates, rate cards |
| `settings-sidebar` | Tenant settings |
| `settings-dialog` | Personal preferences |
| `form-wizard-vertical` | Tenant onboarding |
| `editor` | Document and email templates, catalog descriptions |
| `theme-showcase` | Brand and theme studio |

### Stretch (only if a real need appears)

| Template | Candidate use |
|---|---|
| `canvas-editor` | Barcode label designer |
| `documentation-technical`, `ide` | Public API docs and webhook playground, once a server exists |

That maps 55 of 58 templates to a real screen: all of them in the client-first phase. `login` is also the template of the platform console, which is deferred to M8. The three stretch templates are not built unless the feature is justified.

## 6. Component highlights beyond the templates

| Component | Use |
|---|---|
| `AppShell`, `SideNav`, `TopNav`, `MobileNav` | All shells; `mobileNav` breakpoint for warehouse tablets and phones. The breadcrumbs are our own, from `Link` and `Text`, because `Breadcrumbs` weighs too much (DEC-52) |
| `Table` + plugin hooks (sorting, filtering, selection, pagination, infinite scroll, grouping, tree data, row expansion, sticky columns, column resize/settings, row and column virtualisation) | Every data grid; `DataTable` in the project's UI package is the shared composition. It has sorting and pagination; the others are added when a screen needs them (DEC-48) |
| `PowerSearch` | Structured filters on assets, orders, customers |
| `CommandPalette`, `Kbd` | Global jump-to and actions in the staff apps |
| `Calendar`, `DateRangeInput`, `DateTimeInput`, `TimeInput` | Rental period selection, maintenance scheduling |
| `Stepper`, `ProgressBar`, `Timer`, `Timestamp` | Order progress, prep progress, time-to-pickup |
| `Lightbox`, `Carousel`, `Thumbnail`, `CommentPin` | Gear photos; pinning damage notes onto check-in photos |
| `Chat`, `Markdown`, `Citation` | Messaging and the gear advisor (answers cite catalog items) |
| `TransferList`, `TreeList`, `Tokenizer`, `Typeahead`, `MultiSelector` | Kit building, category tree, customer and asset pickers |
| `Dialog`, `AlertDialog`, `Drawer`, `BottomSheet`, `Popover`, `HoverCard` | Confirmations, side detail panels, mobile scan sheets, asset previews |
| `Toast`, `Banner`, `EmptyState`, `Skeleton`, `Spinner` | The standard loading, empty, error and success states (doc 05). `LoadingState` and `ErrorState` of the project's UI package for the first and the third, `EmptyState` as it is (DEC-48) |
| `Field`, `FormLayout`, `FieldStatus`, `InputGroup`, `FileInput`, `NumberInput`, `Switch`, `RadioList`, `CheckboxList`, `SelectableCardGroup`, `SegmentedControl` | All forms |
| `Resizable`, `Layout`, `Section`, `Grid`, `Stack` | Split views (order + conversation), page structure |
| `CodeDiff`, `MetadataList` | Audit log entries showing before / after |
| `RichTextEditor`, `RichTextView` (`@astryxdesign/richtext`) | Descriptions, templates, internal notes |

### Gaps Astryx does not cover (custom work)

| Gap | Plan |
|---|---|
| Resource timeline (rows = assets, columns = time, bars = bookings) | Build `AvailabilityTimeline` in the project's UI package from Astryx primitives and virtualisation hooks. The lab `Schedule` component is an event calendar, not a resource timeline, and is canary-only. This is the largest custom component in the project. |
| Charts | Recharts (the library the official dashboard templates import), wrapped once so colours come from Astryx data tokens, loaded with dynamic import (DEC-29). The wrapper also owns right-to-left: axis side, label order, and keeping each number together with its unit (DEC-28). Swap to `@astryxdesign/charts` when it has a stable release. |
| Barcode / QR scanning | Browser camera APIs behind a project hook; UI in `BottomSheet` / `Dialog`. |
| Signature capture | Small custom canvas component. |

Each gap is written down as a finding and reported to Astryx once it has been validated (rule U10).

## 7. The project's UI package as an Astryx integration

Astryx lets any package contribute components, templates, themes, docs and agent guidance to the CLI through an `astryx.integration.mjs` manifest. The project's product-level components live in `packages/ui` and are registered this way, so:

- `astryx search` and `astryx component <Name>` answer for the project's components exactly as for core ones.
- The project's page patterns become templates agents can scaffold (`astryx template order-detail <path>`).
- The app needs no configuration: a workspace dependency with a manifest is linked automatically.
- CI runs two commands, because neither catches every breakage alone (DEC-27). `astryx integration check --strict --next` compares each component's documented props with its TypeScript props and fails on a documented import path that `exports` does not declare. `astryx integration verify` fails when a consumer cannot resolve a documented component. Without `--next`, `check --strict` passes with a wrong import path. `--next` enables checks planned for the next minor release, so an Astryx upgrade can add new failures. With `--next`, each component also needs an example: a template in `packages/ui/templates` that uses it. Each template is also compared with a picture of it (DEC-49), so it shows the states that matter, has fixed data and no clock.
- The project's `agentDocs` are merged into the block `astryx init` writes. The limit is 8 lines of 240 characters per package, so they point to the engineering rules rather than hold them.

## 8. Agent workflow

Set up once:

1. The managed Astryx block lives in `apps/web/AGENTS.md` and `apps/web/CLAUDE.md`. `pnpm exec astryx init`, run in `apps/web`, writes it, and running it again updates it; it writes only to the folder it runs in, and to `CLAUDE.md` only if the file exists. Each run also creates `GEMINI.md`, which is deleted. The root `AGENTS.md` holds the project's rules and points to the app's file; the root `CLAUDE.md` is one line, `@AGENTS.md`.
2. Claude Code plugin: `claude plugin marketplace add meta/astryx`, then `claude plugin install astryx@astryx`.
3. `agentRules: false` and `experimental.agentUpgrade: false` in `next.config` stop `next dev` from adding two blocks of its own to `AGENTS.md`.

For every UI task, in order:

1. `pnpm exec astryx build "<what the page is for>"` — names the template, the blocks and the components.
2. `pnpm exec astryx template <name> <path>` — scaffold; keep frame, gap and padding.
3. `pnpm exec astryx component <Name>` for every component before using it (`--dense` to save context).
4. Re-read each file: no raw `<div>`/`<span>` where a component exists, no stylesheet beyond the exceptions in rule U5, no hex or px literals.
5. The doctor gate script must pass (DEC-22). It wraps `pnpm exec astryx doctor --built <app folder> --json` and runs after the build.
6. Review against `astryx docs is-my-code-good` before requesting review.

Other tools in use: `astryx search`, `astryx hook`, `astryx docs <topic>`, `astryx theme …`, `astryx upgrade`, `astryx gap-report`, `astryx manifest --json`. `astryx mcp` exists for tools that cannot run commands; Claude Code can, so it is not needed here.
