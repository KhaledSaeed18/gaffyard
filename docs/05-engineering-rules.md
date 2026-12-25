# 05 — Engineering rules

These rules are binding for people and agents alike. "MUST" and "NEVER" rules are enforced by tooling wherever a tool can check them; the last column of each table says how. A rule changes only through a recorded decision in doc 07.

## 1. TypeScript

| # | Rule | Enforced by |
|---|---|---|
| T1 | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` are on in every package. | shared tsconfig |
| T2 | NEVER use `any`, non-null `!`, `@ts-ignore`, or `as` casts outside a parsing boundary. `@ts-expect-error` needs a comment with the reason. | linter |
| T3 | No `enum`. Use `as const` objects with a derived union type. | linter |
| T4 | Entity ids are branded types (`OrderId`, `AssetId`); a plain `string` is not accepted where an id is expected. | types |
| T5 | Data crossing a boundary (network, storage, URL, form submit) is parsed with a Zod schema from `packages/contracts`. Types are inferred from schemas, never written twice. | review, contract tests |
| T6 | Every `switch` over a union ends with an exhaustiveness check. | linter |
| T7 | Money is `{amount: integer minor units, currency}`. NEVER a float. All arithmetic goes through the money helpers in `packages/domain`. | types, lint rule on `*` and `/` in money modules |
| T8 | Dates on the wire are ISO-8601 UTC strings. Rental periods are half-open `[start, end)`. Display always converts to the tenant's time zone through one formatter. | review |

## 2. Architecture boundaries

| # | Rule | Enforced by |
|---|---|---|
| A1 | Dependency direction is one way: `app` → `features` → `shared` → workspace packages. Nothing imports upward. | boundaries check in CI |
| A2 | A feature is imported only through its `index.ts`. Deep imports into another feature are forbidden. | boundaries check |
| A3 | A feature NEVER imports another feature. Screens that combine features are composed in `app/` or in a named composition under `shared/compositions`. | boundaries check |
| A4 | `packages/domain` and `packages/contracts` have no React, no DOM, no Next.js, no fetch. They must run unchanged on a server. | package dependency lint |
| A5 | Business rules (pricing, availability, status transitions, permission checks) live in `packages/domain` only. Components and API handlers call them; they never re-implement them. | review |
| A6 | Files in `app/` contain routing only: layouts, pages, loading and error boundaries, metadata. No business logic, no data shaping. | review |
| A7 | Components are Server Components by default. `'use client'` is added at the lowest component that needs it, never on a layout to make an error go away. | review |
| A8 | No barrel files except a feature's public `index.ts`. | linter |
| A9 | No circular dependencies, no unused exports, no unused dependencies. | dependency checks in CI |

## 3. Astryx and UI

| # | Rule | Enforced by |
|---|---|---|
| U1 | Every page starts from `astryx build` and a template. Building a page from scratch needs a reason in the PR. | PR checklist |
| U2 | Read `astryx component <Name>` before using a component. NEVER guess props. | review |
| U3 | NEVER use a raw `<div>`, `<span>`, `<button>`, `<input>`, `<a>` or `<table>` where an Astryx component exists. Layout uses `Stack`, `HStack`, `VStack`, `Grid`, `Layout`, `Section`, `Center`. | `astryx doctor --built`, zero warnings |
| U4 | NEVER hardcode colours, spacing, radii, shadows, font sizes or durations. Use component props first, then design tokens. | doctor, lint rule on hex/px literals |
| U5 | NEVER use `style={{}}`, imported `.css` files, CSS modules or Tailwind. Custom styles are StyleX `stylex.create` in the component file, using tokens. | linter, doctor |
| U6 | Changing how a kind of component looks everywhere is a theme change. NEVER wrap an Astryx component just to restyle it. | review |
| U7 | Import from per-component entries (`@astryxdesign/core/Button`). NEVER from the package root. | lint restricted import |
| U8 | Product components live in `packages/ui`, each with a `.doc.mjs` so the CLI documents it. A component used in two features moves there. | integration check |
| U9 | Swizzling (ejecting) an Astryx component requires a decision record: why the theme and composition were not enough, and who owns the upgrade cost. | doc 07 |
| U10 | A missing Astryx capability is reported with `astryx gap-report` before any workaround is built. | PR checklist |
| U11 | Every screen implements all five states: loading (`Skeleton`), empty (`EmptyState`), error (`Banner` or error boundary with retry), partial / stale, and success. | PR checklist, tests |
| U12 | Every screen works at 360 px, 768 px and 1280 px wide, in light and dark mode, and in left-to-right and right-to-left. The responsive behaviour of each region is written as a comment contract next to the layout (Astryx's responsive guidance). | visual tests |
| U13 | Icons come only from the theme's icon set through `Icon`. No inline SVG in feature code. | doctor |

## 4. Data and state

| # | Rule | Enforced by |
|---|---|---|
| D1 | Server state lives only in TanStack Query. NEVER copy query data into `useState` or a store. | review |
| D2 | Queries and mutations are defined once per feature as option factories in `features/<name>/api`. Components never call `fetch` or build query keys by hand. | lint restricted import of the API client |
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
| F2 | Every input is inside an Astryx `Field` with a visible label; errors use `FieldStatus`; server field errors map back onto fields. | a11y tests |
| F3 | Submit buttons show pending state and block double submission. Destructive actions confirm through `AlertDialog`. | tests |
| F4 | Unsaved changes prompt before navigation on long forms and wizards. Wizard progress survives reload. | tests |

## 6. Internationalisation and accessibility

| # | Rule | Enforced by |
|---|---|---|
| I1 | No user-visible string literal in components. All copy goes through the message catalog, with ICU plurals and no string concatenation. | lint rule, pseudo-locale test |
| I2 | Numbers, money, dates and relative times are formatted only through the shared formatters. | lint restricted `toLocaleString` / `Intl` in features |
| I3 | Use logical CSS properties only (`inline-start`, not `left`). | lint rule in StyleX |
| I4 | WCAG 2.2 AA is the floor: full keyboard operation, visible focus, correct names and roles, 4.5:1 text contrast, no information by colour alone. | axe in end-to-end tests, manual screen-reader pass per release |
| I5 | Status is announced: async results use Astryx's announce hooks or `Toast`; route changes move focus to the page heading. | tests |
| I6 | Motion respects reduced-motion settings; nothing essential depends on hover. | review |

## 7. Performance

| # | Budget or rule | Enforced by |
|---|---|---|
| P1 | Storefront pages: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 on a mid-range phone profile. | Lighthouse CI |
| P2 | First-load JavaScript budget per route group, set in Phase 0 from the measured baseline and only raised by a decision record. | bundle size check |
| P3 | Lists over 100 rows are virtualised or paginated. | review |
| P4 | Heavy modules (charts, rich text editor, availability timeline, scanner) are loaded with dynamic import at the point of use. | bundle check |
| P5 | Images go through the framework image component with explicit dimensions. | linter |
| P6 | NEVER add manual `useMemo` / `useCallback` for speed without a profile showing the need; the React Compiler handles memoisation. | review |

## 8. Testing and definition of done

A change is done only when all of these hold:

1. Types, lint, format, boundaries and dependency checks pass.
2. `packages/domain` changes have unit tests covering every branch of pricing, availability and status-transition logic touched (100 % branch coverage is required in that package).
3. New UI has component tests for its five states and its main interactions, run against the mock API.
4. A user journey that changed has an end-to-end test, run in English left-to-right and Arabic right-to-left.
5. Accessibility checks pass on every changed screen.
6. `astryx doctor --built` reports no failures and no warnings.
7. Visual snapshots are updated intentionally (light and dark) and reviewed.
8. Bundle and performance budgets hold.
9. Copy is in both locale catalogs.
10. Docs are updated when behaviour, a contract or a rule changed.

Tests assert behaviour through roles and labels, not implementation details or test ids. Tests NEVER share state or depend on order; the mock database is reset and reseeded deterministically for each test.

## 9. Git and review

| # | Rule |
|---|---|
| G1 | Trunk-based: short-lived branches, squash merge, `main` always deployable. |
| G2 | Conventional Commits; the PR title is the squash commit message. |
| G3 | One concern per PR, target under 400 changed lines excluding generated files and snapshots. |
| G4 | Every PR fills the template: what and why, screenshots in both modes and both directions for UI, test evidence, the checklist from section 8. |
| G5 | CI is the gate. No merge with a failing or skipped check; no disabling a rule inline without a linked decision. |
| G6 | Dependencies are added deliberately: state why an existing dependency or Astryx itself does not cover the need. `@astryxdesign/*` versions move together. |
| G7 | Secrets never enter the repository or client bundles. Environment variables are validated at startup by a schema. |

## 10. Rules for AI agents

1. Read `AGENTS.md` and docs 03–05 before changing code.
2. Follow the Astryx workflow in doc 04 section 8 for every UI change; never write Astryx code from memory.
3. Never weaken a check to make it pass: no disabling lint rules, loosening types, deleting tests, or raising budgets. Stop and report instead.
4. Never add a dependency, a store, a swizzled component or a new architectural pattern without a decision record approved by a person.
5. Keep changes inside the task's feature; cross-feature changes are separate PRs.
6. Report honestly: what was done, what was verified and how, what was not.
