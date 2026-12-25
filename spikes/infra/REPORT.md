# M0 infrastructure spike: report

Run on 2026-12-25, macOS (Apple silicon), Node 24.15.0, pnpm 12.30.1. Everything below was executed in `spikes/infra/` unless it is listed under "Not verified". Output excerpts are trimmed, not reworded.

## Summary

| Experiment | Verdict | Finding | Recommendation |
|---|---|---|---|
| B1 Astryx integration | WORKS WITH CAVEAT | The app needs no config: a workspace dependency is auto-linked. `integration check --strict` does **not** catch a wrong import path. | Run `integration check --strict --next` **and** `integration verify` in CI. |
| B2 Host 1, MSW service worker | WORKS WITH CAVEAT | Works in `next dev` and `next build` + `next start`, after three fixes (server graph, double start, hot reload). | Use as the default. |
| B2 Host 2, `msw/node` | WORKS | Same handler functions, 4 tests in 195 ms. | Use for contract tests. |
| B2 Host 3, Route Handler | WORKS WITH CAVEAT | Works under `cacheComponents`, but the data is shared by all visitors and lost on restart or handler edit. | Keep as the fallback. |
| B2 IndexedDB persistence | WORKS | Created data survives reload; reset returns to seed data. | Adopt. |
| B3 TanStack Query, nuqs, TanStack Form | WORKS WITH CAVEAT | One schema for form and contract; a `409` lands on the field. `<Suspense>` is mandatory around nuqs hooks. | Adopt. Reword rule F2 (see B3). |
| B4 Boundaries (dependency-cruiser) | WORKS | 17 violations out of 17 fail; the one allowed case passes. | Adopt the config as is. |
| B4 Lint (Biome) | WORKS WITH CAVEAT | Three rules need small GritQL plugins. Many rules default to `warn`, which exits 0. | Adopt with `--error-on-warnings`. |
| B4 Dead code (knip) | WORKS WITH CAVEAT | Blind to dead code in packages that export `"./*"` until `includeEntryExports` is set. | Adopt the config as is. |
| B5 Vitest unit + browser | WORKS WITH CAVEAT | Browser Mode, Astryx CSS and axe all work. A run from the repo root ignores a package's coverage threshold. | Repeat the threshold in the root config. |
| B6 Turborepo and strict TypeScript | WORKS WITH CAVEAT | Second run is a full cache hit. All strict flags pass; `exactOptionalPropertyTypes` changes how optional props are passed. | Adopt. Keep `skipLibCheck: true`. |

No experiment ended as FAILS.

## Versions

| Package | Version | Package | Version |
|---|---|---|---|
| next | 16.5.3 | @biomejs/biome | 2.6.12 |
| react, react-dom | 19.3.1 | dependency-cruiser | 18.9.1 |
| typescript | 6.0.3 | knip | 6.58.0 |
| @astryxdesign/core, cli, theme-neutral | 0.7.35 | turbo | 2.11.17 |
| @stylexjs/stylex (required peer) | 0.19.2 | vitest, @vitest/browser-playwright, @vitest/coverage-v8 | 5.1.2 |
| msw | 3.0.13 | vitest-browser-react | 2.3.0 |
| @tanstack/react-query | 5.108.9 | playwright | 1.65.2 |
| @tanstack/react-form | 1.33.6 | @vitejs/plugin-react | 6.4.0 |
| zod | 4.6.7 | axe-core | 4.14.1 |
| nuqs | 2.10.3 | @types/react / react-dom / node | 19.3.4 / 19.3.0 / 24.19.5 |

- **Build scripts:** none needed approval (`pnpm ignored-builds` → `No packages are denied or awaiting approval`).
- **Playwright is 1.65.2, not 1.66.x.** It is the newest release that uses the cached Chromium build 1255, so no browser was downloaded.
- **`minimumReleaseAge`:** Astryx 0.7.35 was under a day old. pnpm 12 installed it anyway and wrote three `minimumReleaseAgeExclude` entries into `pnpm-workspace.yaml` by itself. Set `minimumReleaseAgeStrict: true` if that should need a person's decision.

## B1. Astryx integration package

**App configuration: none.** With `"@spike/ui": "workspace:*"` in `apps/web/package.json` and no `astryx.config.*`:

```
$ pnpm astryx component Money
package: @spike/ui
**Import:** `import { Money } from '@spike/ui/components/Money';`
- `value`: `MoneyValue` **(required)** - Amount in minor units with its ISO 4217 currency.

$ pnpm astryx search money
name: Money   domain: component   package: @spike/ui

$ pnpm astryx doctor
[info] implicit-integrations - 1 integration loaded from installed dependencies with no astryx.config entry: @spike/ui@0.0.0
```

- Run the CLI from a package that depends on Astryx. From the workspace root the answer is `Error: No component named "Money"`.
- `pnpm astryx integration add component|template|agent-doc …` writes the files, the `exports` entry and the manifest.

**Clean package:** `integration check --strict` exits 0, and so do `doctor integration validate`, `components`, `templates` and `docs`.

**What fails.** One change at a time, reverted after each:

| Deliberate breakage | `check` | `check --strict` |
|---|---|---|
| Documented prop missing from the TypeScript props | 0 (warns) | **1** |
| TypeScript prop missing from the doc | 0 (warns) | **1** |
| Wrong `required` flag | 0 (warns) | **1** |
| Wrong prop type | 0 (warns) | **1** |
| Unknown field in the doc | 0 (warns) | **1** |
| Broken `{@link}` in the doc | 0 (warns) | **1** |
| Syntax error in the doc | **1** | **1** |
| Manifest folder missing | **1** | **1** |
| `agentDocs` line over 240 characters | **1** | **1** |
| Invalid template `type` | **1** | **1** |
| **Doc `import` path that is not in `exports`** | 0 | **0** |
| Doc `import` from another package, or missing | 0 | **0** |
| `exports` entry removed, or pointing to a missing file | 0 | **0** |
| Component export renamed in the `.tsx` only | 0 | **0** |
| Doc `name` changed to a Core name (`Text`) | 0 | **0** |
| Unknown manifest key | 0 | **0** |
| Template importing a Core entry that does not exist | 0 | **0** |

For the wrong import path, two other commands do fail:

```
$ astryx integration check --strict --next          → exit 1
component_import_not_exported: Component doc "components/Money.doc.mjs" gives import "@spike/ui/components/Mony",
but package.json "exports" does not declare "./components/Mony"

$ astryx integration verify                          → exit 1
[fail] Component "Money" advertises import "@spike/ui/components/Mony", but a consumer cannot resolve it
```

`verify` also failed on the `exports` target that does not exist and on the renamed component export. `tsc` covers template imports. `--next` turns on checks planned for the next minor release, so an Astryx upgrade can add new failures.

**agentDocs: yes.** `agentDocs.append` in the manifest; `astryx init` then writes this into the app's `AGENTS.md`:

```
INTEGRATIONS:
- `@spike/ui`: Use Money from @spike/ui for every monetary amount; never format currency by hand.
```

The limit is 8 lines of 240 characters per package (32 lines per project), so it can point to the engineering rules but not hold them.

**Page template: yes.** Put `<name>.tsx` and `<name>.doc.mjs` (`type: 'page'`) in the `templates` folder. `pnpm astryx template location-list src/app/_tpl` wrote a working `page.tsx`.

**`cliCommand: 'pnpm astryx'`** in the manifest makes every command the CLI prints match the project script instead of `pnpm exec astryx`.

## B2. Mock API

Handlers are plain `(request: Request) => Promise<Response>` functions over a store (`packages/mock-api/src/locations.ts`). A route table feeds both hosts: `toMswHandlers(routes)` and `dispatch(routes, request)`.

### Host 1: service worker

The headless run (`apps/web/e2e/flow.mjs`) passed in dev and in production:

```
GET 200 fromServiceWorker=true ?limit=5&sort=name
sort in URL: ?sort=-name first=Tanta
deep link reload: ?sort=-name&cursor=loc_0008 first=Hurghada
POST 409 fromServiceWorker=true
server field error: invalid=true describedby=Code CAI is already used by another location
POST 201 fromServiceWorker=true
survives reload: 13 locations
reset: 12 locations
```

Three problems had to be solved first:

1. **`msw/browser` does not resolve in the server graph.** MSW 3 maps that entry to `node: null`, and Next compiles client components for the server too, including a dynamic `import()` inside an effect:
   ```
   ⨯ ./packages/mock-api/src/browser.ts:1:1
   Error: Module not found: Can't resolve 'msw/browser'
   ```
   Fix: put `typeof window !== 'undefined'` directly in front of the `import()`. The bundler then drops it from the server graph (`shared/lib/mock-api.ts`).
2. **`worker.start()` throws on a second call**, which React Strict Mode triggers in dev: `[MSW] Failed to call "worker.start()": the worker is already started.` Fix: remember the start promise.
3. **A gate component that hides `children` breaks Next's checks.** `Route "/": Could not validate that a segment in your UI has instant navigation. This segment was dropped from rendering.` Fix: gate the request, not the UI. `apiClient` awaits `mockApiReady()` before `fetch`, so the page shell still renders.

**Hot reload of handlers.** Without extra code, an edit does nothing until the next request through the API client. Each edit also starts another worker, and reverting the edit left the old answer in place. With one worker kept on `globalThis`, `worker.resetHandlers(...)`, and `import.meta.turbopackHot?.accept()`:

```
edit to 500: handler returns 500 after 106 ms
edit to 600: handler returns 600 after 107 ms
total after revert 12 | page loads 1 | input "typed before edit" | [MSW] enabled messages 1
```

Data already on screen stays until its query refetches. Changing seed data needs a reset, because the store is kept on purpose.

**Bundle.** The mock is a separate lazy chunk: 268 kB, 91 kB gzipped. In the Host 3 build, no client chunk contained mock code.

### Host 3: Route Handler

The same flow passes with `fromServiceWorker=false`, in dev and production, under `cacheComponents: true`; the route builds as `ƒ (Dynamic)`. Its data is weaker:

- one store is shared by every visitor;
- a restart loses changes (13 locations, then 12);
- a handler edit in dev also reset the store (13, then 12).

### Recommendation: Host 1 as default, Host 3 as fallback

- **Why Host 1:** each visitor gets private data that survives reloads. That matches the IndexedDB decision in doc 03, and a demo host with several server instances cannot corrupt it.
- **When to use Host 3:** clients where service workers are not available, and checks that need `curl`.
- **Switching is one variable** (`NEXT_PUBLIC_API_HOST=msw|route`). A browser that kept the old MSW worker still worked after the switch: the request went to the server.

## B3. Data and state

- **Query factory:** `locationQueries.list(query)` and `locationMutations.create()` in `features/locations/api`. The list is fetched only in the browser.
- **API client:** problem details become `ApiError` with `status`, `code` and `fieldErrors`. Responses are parsed with Zod outside production.
- **`<Suspense>`:** needed around the component that calls `useQueryStates`, not around `NuqsAdapter`, which sits in the root layout. Without it, `next build` exits 1:
  ```
  Error: Route "/": Next.js encountered URL data `useSearchParams()` in a Client Component outside of `<Suspense>`.
  ```
- **Form:** `useAppForm` binds `TextInput` once. `createLocationSchema` is both the form validator and the handler's validator. The `409` is returned from `onSubmitAsync` as `{form, fields}`. Checked in the browser: Enter submits, the field error clears on the next keystroke, and a double click sends one POST.

**Friction between Astryx and TanStack Form**

- **`TextInput` already contains a `Field`.** Astryx documents `Field` as a wrapper for custom controls, so wrapping `TextInput` in it is wrong. Rule F2 and doc 03 section 11 should say: "use the input's own `label` and `status`; use `Field` only for custom controls".
- `onChange` passes the value first, so `onChange={field.handleChange}` works without an adapter.
- The name prop is `htmlName`, not `name`.
- `status` cannot be `undefined` under `exactOptionalPropertyTypes`, so it is spread in only when there is an error.
- Schema errors are objects and server errors are strings, so the binding needs a small `messageOf()`.
- Astryx repeats field errors in a live region. `getByText(error)` therefore finds two elements; tests should assert the field's accessible description.

## B4. Architecture enforcement

Each violation was added alone, then removed. The clean workspace exits 0 with all three tools.

**dependency-cruiser**

| Violation | Exit | Rule that fired |
|---|---|---|
| A1 feature → app | 1 | `features-not-to-app` |
| A1 shared → feature; shared → app | 1 | `shared-not-to-features-or-app` |
| A1 package → app | 1 | `packages-not-to-apps` |
| A2 app → feature internals (alias, type-only, dynamic import) | 1 | `feature-only-through-index` |
| A2 `shared/compositions` → feature internals | 1 | `feature-only-through-index` |
| A3 feature → another feature (its index, or a relative deep path) | 1 | `feature-not-to-other-feature` |
| A1 feature → `shared/compositions` | 1 | `features-not-to-compositions` |
| A4 domain → `react`; domain → `next`; contracts → `react` types | 2 | `pure-packages-allowed-imports` |
| A4 contracts → `node:fs`; domain → `packages/ui` | 1 | `pure-packages-allowed-imports` |
| A9 cycle between two files | 1 | `no-circular` |
| Allowed: `shared/compositions` → a feature's index | 0 | none |

The exit code is the number of errors, so CI must test for non-zero, not for 1.

**A4, no DOM and no fetch:** enforced by `tsc`, because these packages use `lib: ["ES2024"]` and `types: []`. `document`, `window`, `fetch`, `localStorage`, `process`, `URL`, `console`, `setTimeout` and `crypto` each fail `tsc` (exit 2) in `domain` and `contracts`.

**Biome**

| Violation | Exit | Enforced by |
|---|---|---|
| U7 package-root import (value, type, re-export, dynamic; app, `packages/ui`, `features/*/api`) | 1 | `noRestrictedImports` |
| D2 API client in a component or in `app/` (alias or relative) | 1 | `noRestrictedImports` pattern |
| D2 `fetch()` in a component | 1 | `noRestrictedGlobals` |
| D2 `window.fetch`, `globalThis.fetch` | 1 | GritQL plugin (exit 0 without it) |
| Allowed: `fetch` and the client in `features/*/api` | 0 | none |
| A8 barrel file | 1 | `noBarrelFile` |
| U3 raw `<div>`, `<span>`, `<button>`, `<input>`, `<a>`, `<table>` | 1 | `noRestrictedElements` |
| U4 hex colour in a CSS file | 1 | `noHexColors` |
| U5 `style` on a DOM element | 1 | `noInlineStyles` |
| U5 `style` or `className` on an Astryx component | 1 | GritQL plugin (`style` exits 0 without it) |
| T2 `any`, `!`, `@ts-ignore` | 1 | `noExplicitAny`, `noNonNullAssertion`, `noTsIgnore` |
| Type imported without `import type` | 1 | `useImportType` |
| T2 `as` casts (`as const` allowed) | 1 | GritQL plugin (exit 0 without it) |
| T3 `enum` | 1 | `noEnum` |
| React domain: conditional hook, missing effect dependency | 1 | domain rules |
| Next domain: `<img>` | 1 | `noImgElement`, raised to `error` (a warning, exit 0, by default) |
| Import order | 1 | `organizeImports` |

- An `overrides` entry **replaces** a rule's options. The Astryx root ban therefore has to be repeated in each override.
- Biome also formats YAML and Markdown. pnpm rewrites `pnpm-workspace.yaml` itself, so that file, the lockfile and `*.md` are excluded.

**knip**

| Violation | Exit |
|---|---|
| Unused file in the app | 1 |
| Unused export in the app | 1 |
| Unused export or file in a package with `"exports": {"./*": …}` | **0** by default, 1 with `includeEntryExports` |
| Unused dependency | 1 |
| Unlisted dependency | 1 |

**Not enforceable, or only in part**

1. `const { fetch: x } = globalThis` still passes Biome. Review has to catch it.
2. **"Zero doctor warnings" (U3, U4, U13, definition of done).** `astryx doctor --built` needs a path, and warnings exit 0. A raw `<div>`, a raw `<button>` and an inline `style` gave `pass: 31, warn: 1, fail: 0`, exit 0. CI has to read `.data.summary.warn` from `doctor --built . --json`. Point it at the project folder: with `.next` it skips the source checks.
3. **U4, hex literals in TSX:** Biome's `noHexColors` did not report one inside a `style` object. It is caught only because `style` itself is banned.
4. Rules marked "review" in doc 05 (A5, A6, A7, D1 and others) were not attempted.

## B5. Tests

- **Unit:** 3 tests, about 90–110 ms.
- **Browser:** 4 tests in 1.2 s; 1.0 s after deleting Vite's cache. They render `TextInput`, `Money` and `Button` inside `<Theme>` and assert by role, label, text and accessible description. A computed-style assertion proves the Astryx CSS is loaded.
- **Accessibility:** axe runs in Browser Mode by calling `axe.run(element)` from `axe-core`; no wrapper package is needed. It passes on the Astryx tree and reports `label` for a bare `<input>`.
- **Failing tests** exit 1.
- **Coverage gate:** exits 1 below the threshold: `ERROR: Coverage for branches (66.66%) does not meet global threshold (100%)`.

**Caveats**

- A root `vitest run --coverage` **ignores the threshold in the package's own config**: the same uncovered branch exited 0. With the threshold repeated under a glob in the root config, it exits 1.
- `vitest` must also be a root devDependency for a root run. Otherwise: `Cannot find package 'vitest' imported from …/vitest.config.ts`.
- 100 % branch coverage rejects unreachable fallbacks such as `maximumFractionDigits ?? 2`. The code was restructured so that both branches are real.

## B6. Turborepo and strict TypeScript

```
run 1   Tasks: 13 successful, 13 total   Cached:  0 cached, 13 total   Time: 5.876s
run 2   Tasks: 13 successful, 13 total   Cached: 13 cached, 13 total   Time: 12ms >>> FULL TURBO
```

**Invalidation is correct**

- A boundary violation added in `apps/web` re-ran `lint`, `depcruise` and `knip`, and failed the run (exit 1).
- Touching `packages/domain` re-ran `domain`, `ui` and `web`, but not `contracts` or `mock-api`.
- Changing `NEXT_PUBLIC_API_HOST` missed the cache for the web build, as it should.
- The packages ship TypeScript source, so a `transit` task carries source changes to dependants. `build` waits for `typecheck`, because both write to `.next`.

**Strict flags (T1):** `tsc --noEmit` passes in all five packages with every flag on.

- **`exactOptionalPropertyTypes`** rejects `prop={maybeUndefined}` on Astryx (`status`, `description`, `onClick`, column `width`), TanStack Query (`staleTime`, `enabled`) and nuqs options:
  ```
  error TS2375: Type 'undefined' is not assignable to type 'InputStatus' with 'exactOptionalPropertyTypes: true'
  ```
  Use a conditional spread: `{...(hasError && { status })}`. Props typed `ReactNode`, such as Banner's `description`, accept `undefined`.
- **`skipLibCheck: false`:** no errors in Astryx, TanStack, nuqs or MSW types. It does fail on `zod` and `tinybench` (through Vitest) in the packages without DOM types (`Cannot find name 'URL'`, `'EventTarget'`), and on Next's generated `link.d.ts` (`Cannot find namespace 'JSX'`). Keep `skipLibCheck: true`.

## Recommended configuration

Remove `vcs.root` from `biome.json` when it sits at the repository root.

**`biome.json`**

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "plugins": [
    {
      "path": "./biome-plugins/no-global-fetch.grit",
      "includes": [
        "apps/web/src/**",
        "!apps/web/src/features/*/api/**",
        "!apps/web/src/shared/api/**"
      ]
    },
    {
      "path": "./biome-plugins/no-type-cast.grit",
      "includes": [
        "apps/**/*.ts",
        "apps/**/*.tsx",
        "packages/**/*.ts",
        "packages/**/*.tsx",
        "!**/*.test.ts",
        "!**/*.test.tsx",
        "!apps/web/src/shared/api/api-client.ts"
      ]
    },
    {
      "path": "./biome-plugins/no-style-prop.grit",
      "includes": ["apps/web/src/**", "packages/ui/**/*.tsx"]
    }
  ],
  "vcs": {
    "enabled": true,
    "clientKind": "git",
    "useIgnoreFile": true,
    "root": "../.."
  },
  "files": {
    "includes": [
      "**",
      "!**/.next",
      "!**/public/mockServiceWorker.js",
      "!**/astryx-themes.ts",
      "!**/next-env.d.ts",
      "!**/*.md",
      "!**/pnpm-lock.yaml",
      "!**/pnpm-workspace.yaml"
    ]
  },
  "formatter": {
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 100
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single"
    }
  },
  "assist": {
    "enabled": true,
    "actions": {
      "source": {
        "organizeImports": "on"
      }
    }
  },
  "linter": {
    "domains": {
      "next": "recommended",
      "react": "recommended"
    },
    "rules": {
      "preset": "recommended",
      "performance": {
        "noBarrelFile": "error",
        "noImgElement": "error"
      },
      "style": {
        "noEnum": "error",
        "noNonNullAssertion": "error",
        "noInlineStyles": "error",
        "noHexColors": "error",
        "useImportType": "error",
        "noRestrictedImports": {
          "level": "error",
          "options": {
            "paths": {
              "@astryxdesign/core": "Import from the per-component entry, for example @astryxdesign/core/Button (rule U7)."
            }
          }
        }
      },
      "suspicious": {
        "noExplicitAny": "error",
        "noTsIgnore": "error"
      }
    }
  },
  "overrides": [
    {
      "includes": ["apps/web/src/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedGlobals": {
              "level": "error",
              "options": {
                "deniedGlobals": {
                  "fetch": "Call the API through a query or mutation in features/*/api (rule D2)."
                }
              }
            },
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "paths": {
                  "@astryxdesign/core": "Import from the per-component entry, for example @astryxdesign/core/Button (rule U7)."
                },
                "patterns": [
                  {
                    "group": ["**/shared/api/api-client"],
                    "message": "Only features/*/api and shared/api may use the API client (rule D2)."
                  }
                ]
              }
            }
          },
          "correctness": {
            "noRestrictedElements": {
              "level": "error",
              "options": {
                "elements": {
                  "div": "Use Stack, HStack, Grid or Section (rule U3).",
                  "span": "Use Text (rule U3).",
                  "button": "Use Button (rule U3).",
                  "input": "Use TextInput or another Astryx input (rule U3).",
                  "a": "Use Link (rule U3).",
                  "table": "Use Table (rule U3)."
                }
              }
            }
          }
        }
      }
    },
    {
      "includes": ["apps/web/src/features/*/api/**", "apps/web/src/shared/api/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedGlobals": "off",
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "paths": {
                  "@astryxdesign/core": "Import from the per-component entry, for example @astryxdesign/core/Button (rule U7)."
                }
              }
            }
          }
        }
      }
    },
    {
      "includes": ["apps/web/src/features/*/index.ts"],
      "linter": {
        "rules": {
          "performance": {
            "noBarrelFile": "off"
          }
        }
      }
    }
  ]
}
```

**`biome-plugins/no-global-fetch.grit`**

```grit
or {
  `globalThis.fetch`,
  `window.fetch`,
  `self.fetch`,
  `globalThis["fetch"]`,
  `window["fetch"]`
} as $access where {
  register_diagnostic(span=$access, message="Call the API through a query or mutation in features/*/api (rule D2).", severity="error")
}
```

**`biome-plugins/no-type-cast.grit`**

```grit
`$value as $type` where {
  $type <: not r"const",
  register_diagnostic(span=$value, message="No type casts outside a parsing boundary: parse with a schema instead (rule T2).", severity="error")
}
```

**`biome-plugins/no-style-prop.grit`**

```grit
or {
  `style={$value}`,
  `className={$value}`,
  `className="$value"`
} as $attribute where {
  register_diagnostic(span=$attribute, message="No style or className props: use component props or StyleX with tokens (rule U5).", severity="error")
}
```

**`.dependency-cruiser.mjs`**

```js
const WEB = '^apps/web/src';

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'Rule A9: no circular dependencies.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      comment: 'An import that does not resolve would escape every other rule.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'features-not-to-app',
      comment: 'Rule A1: app -> features -> shared -> packages.',
      severity: 'error',
      from: { path: `${WEB}/features/` },
      to: { path: `${WEB}/app/` },
    },
    {
      name: 'shared-not-to-features-or-app',
      comment: 'Rule A1. shared/compositions may import features (rule A3).',
      severity: 'error',
      from: { path: `${WEB}/shared/`, pathNot: `${WEB}/shared/compositions/` },
      to: { path: `${WEB}/(features|app)/` },
    },
    {
      name: 'features-not-to-compositions',
      comment: 'Rule A1: a composition sits above features.',
      severity: 'error',
      from: { path: `${WEB}/features/` },
      to: { path: `${WEB}/shared/compositions/` },
    },
    {
      name: 'packages-not-to-apps',
      comment: 'Rule A1: a workspace package never imports an app.',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'feature-only-through-index',
      comment: 'Rule A2: a feature is imported only through its index.ts.',
      severity: 'error',
      from: { path: `${WEB}/`, pathNot: `${WEB}/features/` },
      to: { path: `${WEB}/features/[^/]+/`, pathNot: `${WEB}/features/[^/]+/index\\.ts$` },
    },
    {
      name: 'feature-not-to-other-feature',
      comment: 'Rule A3: a feature never imports another feature, not even its index.ts.',
      severity: 'error',
      from: { path: `${WEB}/features/([^/]+)/` },
      to: { path: `${WEB}/features/`, pathNot: `${WEB}/features/$1/` },
    },
    {
      name: 'pure-packages-allowed-imports',
      comment:
        'Rule A4: domain and contracts import only zod and each other. An allowlist, so a new package is a decision.',
      severity: 'error',
      from: { path: '^packages/(domain|contracts)/src/', pathNot: '\\.test\\.ts$' },
      to: { pathNot: ['^packages/(domain|contracts)/', 'node_modules/zod/'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(\\.next|coverage|public)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'apps/web/tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'browser', 'node', 'default', 'types'],
    },
  },
};
```

**`knip.json`**

```json
{
  "$schema": "./node_modules/knip/schema.json",
  "ignoreIssues": { "apps/web/src/astryx-themes.ts": ["types"] },
  "workspaces": {
    "apps/web": { "entry": ["e2e/*.mjs"] },
    "packages/contracts": { "includeEntryExports": true },
    "packages/domain": { "includeEntryExports": true },
    "packages/mock-api": { "includeEntryExports": true },
    "packages/ui": {
      "entry": ["astryx.integration.mjs", "components/*.doc.mjs", "templates/*.doc.mjs"]
    }
  }
}
```

**`vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*/vitest.config.ts'],
    // Coverage settings of a project are ignored in a root run, so the gate is repeated here.
    coverage: {
      provider: 'v8',
      include: ['packages/domain/src/**/*.ts'],
      reporter: ['text'],
      thresholds: {
        'packages/domain/src/**': { branches: 100, functions: 100, lines: 100, statements: 100 },
      },
    },
  },
});
```

**`packages/domain/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'unit',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      reporter: ['text'],
      thresholds: { branches: 100, functions: 100, lines: 100, statements: 100 },
    },
  },
});
```

**`packages/ui/vitest.config.ts`**

```ts
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'browser',
    include: ['components/**/*.test.tsx'],
    setupFiles: ['./test/setup.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
      screenshotFailures: false,
    },
  },
});
```

**`turbo.json`**

```json
{
  "$schema": "./node_modules/turbo/schema.json",
  "globalDependencies": ["tsconfig.base.json"],
  "tasks": {
    "transit": { "dependsOn": ["^transit"] },
    "typecheck": { "dependsOn": ["transit"] },
    "test": { "dependsOn": ["transit"] },
    "integration": { "dependsOn": ["transit"] },
    "build": {
      "dependsOn": ["transit", "typecheck"],
      "outputs": [".next/**", "!.next/cache/**", "!.next/dev/**"]
    },
    "//#lint": {},
    "//#depcruise": {},
    "//#knip": {}
  }
}
```

**`tsconfig.base.json`**

```json
{
  "compilerOptions": {
    "target": "ES2024",
    "lib": ["ES2024"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "types": [],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "noEmit": true,
    "skipLibCheck": true
  }
}
```


## Surprises and risks

1. `integration check --strict` passes with a wrong import path. This is the check doc 04 relies on.
2. Several tools report a problem and still exit 0: Biome warnings, `astryx doctor` warnings, and a root Vitest run without its own threshold.
3. knip reports nothing for dead code in packages that use wildcard exports.
4. `@stylexjs/stylex` is a required peer of Astryx even when only the prebuilt CSS is used.
5. `next dev` writes its own block into `apps/web/AGENTS.md`, next to Astryx's block, and says it re-adds the block if removed. `agentRules: false` turns it off. `astryx init` also creates `GEMINI.md`.
6. Astryx's generated agent text says there is no StyleX compiler and not to use `xstyle`. That was true in this spike but contradicts rule U5; check it again once StyleX is set up.
7. `next start` renames its process to `next-server`, so `pkill -f "next start"` leaves it on the port. One Host 3 test run hit such a stale server; it was discarded and repeated.
8. The first install took 6 minutes on a slow network while another spike was installing.

## Not verified

- A Vercel preview, or any host other than `localhost`. Doc 03 section 12 item 4 asks for one.
- Browsers other than Chromium, private windows, and service workers over plain HTTP on a LAN address.
- MSW together with a strict Content-Security-Policy.
- StyleX, theming beyond the neutral theme, i18n and React Compiler (the other spike).
- `astryx.config.mjs` with an explicit `integrations` list. The docs describe it; auto-linking made it unnecessary.
- Biome's exhaustive-switch rule (T6), money arithmetic lint (T7) and string-literal lint (I1).
- Turborepo remote caching, and any of this on Linux or CI.
- Latency and failure injection, and `409` version conflicts, in the mock API.
- Playwright 1.66.x.
