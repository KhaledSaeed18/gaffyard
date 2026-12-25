# 04 — Astryx usage plan

How this project uses Astryx, feature by feature. Facts here were read from `meta/astryx` at commit `247afec` (2026-12-25, release 0.7.35). Anything marked **verify** has not been run yet and is checked in M0.

## 1. Packages and version policy

| Package | Use | Channel |
|---|---|---|
| `@astryxdesign/core` | All UI primitives, layout, hooks, i18n, theme runtime | stable, pinned exactly |
| `@astryxdesign/cli` | Docs, templates, themes, doctor, codemods (dev dependency) | stable, same exact version as core |
| `@astryxdesign/theme-neutral` | Base theme the Gaffyard brand theme extends | stable, same exact version |
| `@astryxdesign/theme-{stone,matcha,butter,chocolate,gothic,y2k}` | Tenant brand presets | stable, same exact version |
| `@astryxdesign/richtext` | Rich text editor and viewer (Lexical) | stable, same exact version |
| `@stylexjs/stylex` | Peer dependency of core; also the project's own layout styles | `^0.19` |
| `@astryxdesign/charts`, `vega`, `lab` | Not used in production code while canary-only | revisit each release |

Rules:

- Every `@astryxdesign/*` package is pinned to one exact version and upgraded together in one PR, followed by `astryx upgrade --from <old> --apply`.
- pnpm's release-age delay exempts the whole `@astryxdesign/*` scope (Astryx's own guidance), so packages from different releases never mix.
- The CLI is always invoked as `pnpm astryx …` through a `package.json` script. The unscoped `astryx` npm name is an unrelated package.

## 2. How Astryx is consumed

- **Prebuilt CSS, not a source build.** `globals.css` imports `fonts.css`, `reset.css`, `astryx.css`, then the theme CSS, in that order (the order is the cascade: `reset` < `astryx-base` < `astryx-theme`).
- **The project's own styles use StyleX.** The preferred setup is the StyleX-documented one: `@stylexjs/postcss-plugin` with `withStylex`, `compiler: 'babel'` inside the PostCSS config, and no Babel config file. The fallback is the setup in Astryx's `apps/example-nextjs-stylex` (a `babel.config.js` plus the PostCSS plugin), which runs on default `next dev` / `next build`. The M0 spike decides between them; see doc 03 section 11. Both use `useCSSLayers.before: ['reset','astryx-base','astryx-theme']` so product styles always win without `!important`.
- **Why StyleX is required, not optional:** 17 of the 58 page templates (kanban board, most dashboard variants, most table variants, settings dialog, editors) call `stylex.create`, which throws at runtime without the compiler.
- **No Tailwind, no CSS modules, no global CSS beyond the import file.** `astryx doctor --built` warns on raw elements, icons and custom styles; those warnings are treated as failures.
- **Imports use per-component entries** (`@astryxdesign/core/Button`), never the package root, so Server Components do not pull every client component.
- A source build (`@astryxdesign/build`, `withAstryx()`) is only adopted if a component is swizzled. Swizzling needs a written decision (see doc 05).

## 3. Theming

| Need | Astryx mechanism |
|---|---|
| Product brand theme | `defineTheme({extends: neutralTheme, …})` in `src/themes/gaffyard/`, built with `astryx theme build`, registered with `astryx theme add` |
| Tenant picks a look | The seven stock themes are presets; the generated `astryx-themes` module maps slug → theme |
| Tenant brand colour | `themePalette({accent, neutral, recipe: 'astryx-oklch-v2'})` from `@astryxdesign/core/palette`, applied at runtime from tenant settings; the recipe is pinned so shades stay stable across upgrades |
| Light / dark / system | `<Theme mode>`; choice stored in a cookie so the server sets `<html data-theme>` for a correct first paint |
| Dark sidebar inside a light app, storefront vs console | Nested `<Theme>` providers |
| Compact warehouse screens vs roomy storefront | Density as a theme change (`--spacing-*`, `--size-element-*`), never per-page overrides |
| Restyling one kind of part (side nav item, form gap) | The theme's `components` section, never props or styles on one page |
| Theme studio screen for tenant admins | `theme-showcase` template with live preview |

## 4. Internationalisation

- Astryx component strings: `InternationalizationProvider` from `@astryxdesign/core/i18n` with the shipped locale catalogs.
- Direction: Astryx derives `rtl` from the locale and mirrors layout, icons, arrow keys and overlay sides once `<html dir>` matches. `lang` and `dir` are set on `<html>` on the server.
- Product copy uses the project's own i18n library (doc 03); the two systems share one locale value.
- Launch locales: English and Arabic. A pseudo-locale is used in tests to catch hardcoded strings and truncation.

## 5. Template map

Every page starts from `astryx build "<what the page is for>"` and `astryx template <name> <path>`; the frame, gaps and padding of the template are kept and the content replaced. The intended starting template for each screen:

### Shells and entry

| Template | Screen |
|---|---|
| `shell-top-nav` | Storefront shell |
| `shell-nav` | Customer portal shell |
| `shell-side-nav` | Ops console and back-office shells |
| `login-split` | Customer sign-in and sign-up |
| `login-sso` | Staff sign-in for tenants with single sign-on |
| `login-card` | Invite acceptance, password reset, re-authentication |
| `login` | Platform console sign-in |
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

That places 55 of 58 templates on a real screen; the three stretch templates are not built unless the feature is justified.

## 6. Component highlights beyond the templates

| Component | Use |
|---|---|
| `AppShell`, `SideNav`, `TopNav`, `MobileNav`, `Breadcrumbs` | All shells; `mobileNav` breakpoint for warehouse tablets and phones |
| `Table` + plugin hooks (sorting, filtering, selection, pagination, infinite scroll, grouping, tree data, row expansion, sticky columns, column resize/settings, row and column virtualisation) | Every data grid; one shared composition in the project's UI package |
| `PowerSearch` | Structured filters on assets, orders, customers |
| `CommandPalette`, `Kbd` | Global jump-to and actions in the staff apps |
| `Calendar`, `DateRangeInput`, `DateTimeInput`, `TimeInput` | Rental period selection, maintenance scheduling |
| `Stepper`, `ProgressBar`, `Timer`, `Timestamp` | Order progress, prep progress, time-to-pickup |
| `Lightbox`, `Carousel`, `Thumbnail`, `CommentPin` | Gear photos; pinning damage notes onto check-in photos |
| `Chat`, `Markdown`, `Citation` | Messaging and the gear advisor (answers cite catalog items) |
| `TransferList`, `TreeList`, `Tokenizer`, `Typeahead`, `MultiSelector` | Kit building, category tree, customer and asset pickers |
| `Dialog`, `AlertDialog`, `Drawer`, `BottomSheet`, `Popover`, `HoverCard` | Confirmations, side detail panels, mobile scan sheets, asset previews |
| `Toast`, `Banner`, `EmptyState`, `Skeleton`, `Spinner` | The standard loading, empty, error and success states (doc 05) |
| `Field`, `FormLayout`, `FieldStatus`, `InputGroup`, `FileInput`, `NumberInput`, `Switch`, `RadioList`, `CheckboxList`, `SelectableCardGroup`, `SegmentedControl` | All forms |
| `Resizable`, `Layout`, `Section`, `Grid`, `Stack` | Split views (order + conversation), page structure |
| `CodeDiff`, `MetadataList` | Audit log entries showing before / after |
| `RichTextEditor`, `RichTextView` (`@astryxdesign/richtext`) | Descriptions, templates, internal notes |

### Gaps Astryx does not cover (custom work)

| Gap | Plan |
|---|---|
| Resource timeline (rows = assets, columns = time, bars = bookings) | Build `AvailabilityTimeline` in the project's UI package from Astryx primitives and virtualisation hooks. The lab `Schedule` component is an event calendar, not a resource timeline, and is canary-only. This is the largest custom component in the project. |
| Charts | Recharts (the library the official dashboard templates import), wrapped once so colours come from Astryx data tokens; swap to `@astryxdesign/charts` when it has a stable release. |
| Barcode / QR scanning | Browser camera APIs behind a project hook; UI in `BottomSheet` / `Dialog`. |
| Signature capture | Small custom canvas component. |

Each gap is also filed with `astryx gap-report` so it is on record upstream.

## 7. The project's UI package as an Astryx integration

Astryx lets any package contribute components, templates, themes, docs and agent guidance to the CLI through an `astryx.integration.mjs` manifest. The project's product-level components live in `packages/ui` and are registered this way, so:

- `astryx search` and `astryx component <Name>` answer for the project's components exactly as for core ones.
- The project's page patterns become templates agents can scaffold (`astryx template order-detail <path>`).
- `astryx integration check --strict` runs in CI; it validates the manifest and docs and compares each component's documented props with its TypeScript props (**verify** in M0 which findings fail the build and which only warn).
- The project's `agentDocs` are merged into the block `astryx init` writes, so project rules reach every agent automatically.

## 8. Agent workflow

Set up once:

1. `pnpm astryx init --all` writes the managed Astryx block into `AGENTS.md` and `CLAUDE.md`.
2. Claude Code plugin: `claude plugin marketplace add meta/astryx`, then `claude plugin install astryx@astryx`.
3. `package.json` script `"astryx": "node node_modules/@astryxdesign/cli/clients/cli/bin/astryx.mjs"`.

For every UI task, in order:

1. `pnpm astryx build "<what the page is for>"` — names the template, the blocks and the components.
2. `pnpm astryx template <name> <path>` — scaffold; keep frame, gap and padding.
3. `pnpm astryx component <Name>` for every component before using it (`--dense` to save context).
4. Re-read each file: no raw `<div>`/`<span>` where a component exists, no imported `.css`, no hex or px literals.
5. `pnpm astryx doctor --built .` must report zero failures and zero warnings.
6. Review against `astryx docs is-my-code-good` before requesting review.

Other tools in use: `astryx search`, `astryx hook`, `astryx docs <topic>`, `astryx theme …`, `astryx upgrade`, `astryx gap-report`, `astryx manifest --json`. `astryx mcp` exists for tools that cannot run commands; Claude Code can, so it is not needed here.
