# Verification of the core stack spike

Independent re-run of `REPORT.md` (commit `14837b7`) on 2026-12-25, same machine and versions, headless Chromium 1255. Scripts are in `followup/`, new setups in `variants/{a-loader-fixed,pre-paint,tenant-host,workspace}`. The machine was shared (load 10 to 16), so timings are relative.

**Verdict: mostly accurate.** Every number and behaviour I re-ran came back the same, except the points under "Corrections". Two of those are bugs in the recommended StyleX setup, and the dark-mode recommendation should change.

## Corrections to the report

1. **The recommended loader can serve stale class names.** It `require`s its options, so they are not in Turbopack's cache key. Change an option, restart `next dev` with a warm cache: the JS keeps the old classes, the CSS has the new ones, and every app style disappears without an error. Seen twice. StyleX `main` and variant (b) do not have it. Fixed in `variants/a-loader-fixed` by passing the options as loader options.
2. **Dev and production merge styles differently.** `dev: true` turns on `debug`, which renames style keys (`backgroundColor-kWkggS` instead of `kWkggS`), so `stylex.props` cannot merge with Astryx's prebuilt styles in dev. `xstyle={{ backgroundColor: null }}` on a primary Button: `rgb(180, 83, 9)` in dev, transparent in production. `debug: false` fixes it. The report does not mention it.
3. **"About a third faster than (b)" holds only with React Compiler off.** With it on, as recommended, 600 components compile in 6.0, 6.6, 6.8 s against 7.6, 7.6, 7.7 s: about 15%, or 1 s of a 12 s build. The small app shows no difference.
4. **Doctor has a third kind of finding.** Importing `globals.css` counts, because a stylesheet containing `@stylex;` is not a pure import sheet. So an app that uses StyleX can never reach zero warnings, with or without the templates.
5. **"Typed routes check almost nothing" is partly caused by the `[look]` segment.** Without it, `next/link` rejects `/en/nope`. With it, `/en/nope` passes. next-intl's and Astryx's `Link` accept anything in both.
6. **The tenant stylesheet URL is keyed by accent only, but sent as `immutable` for a year.** After an Astryx upgrade or a brand theme change, browsers keep the old CSS.
7. **The proxy rewrite does not need Next's internal headers.** `NextResponse.rewrite` plus copying `link` and cookies does the same (`variants/tenant-host/overlay/src/proxy.ts`).
8. `checks/stylex.mjs` measures the wrong element on the kanban page (`"width":0`), so it did not prove the board is styled. It is: four 300 px columns, checked by screenshot.

Weakened checks: `skipLibCheck: true` in `tsconfig.json`, not mentioned. With it off, `tsc` reports three errors, all in `.next/types` and next-intl's declarations. One `biome-ignore` comment. No `ignoreBuildErrors`, `@ts-` comment, `any`, `suppressHydrationWarning` or swallowed exit code. No linter was run.

## Part 1

| # | Result | Evidence |
|---|---|---|
| V1 | PARTLY | Configs match the report; `skipLibCheck` undisclosed |
| V2 | PARTLY | Works as reported; corrections 1 to 3 |
| V3 | CONFIRMED | Dialog, input and sort work. The bail-out is in template code: `kanban/page.tsx` line 694, `getColumnRef`. `memo_cache_sentinel` 32 times on, 1 off |
| V4 | CONFIRMED | Build passes with all three flags; correction 5 |
| V5 | CONFIRMED | `<html lang="ar" dir="rtl">`; `followup/locale.mjs` |
| V6 | PARTLY | 27 pass, 1 warn, 0 fail, 11 info, exit 0; correction 4 |
| V7 | CONFIRMED | Same sizes to 0.1 kB; the 134 kB "Next alone" figure was not re-measured |

### V2 StyleX

- `withStylex` is in none of the 34 published versions: `npm view @stylexjs/postcss-plugin@<v> exports main` gives only `src/index.js`. Latest is 0.19.2 (2026-11-12). StyleX `main` is still `8aad6b6`, and `vendor/` is identical to it.
- Override: the app rule wins from `app.priority4`, with no `!important` in the app layers. Hot reload: 118 ms for a style, 72 ms for a `defineVars` file, page state kept. `defineConsts` through `@/` works too. Error positions and source maps point at the original lines.
- Collision, `followup/override.mjs`, destructive Button: `rgb(255, 196, 190)` with prefix `g`, `rgb(201, 48, 58)` with prefix `x`.
- A distinct prefix fixes class names completely: the name is prefix + hash of property, value and conditions. It does **not** cover variables. A `defineVars` key that starts with `--` is used as is, so an app variable called `--color-error` would override Astryx's token. Ban `--` keys in `defineVars`.
- Which files Babel touches, counted by instrumenting both setups: the loader runs on the 5 files that import StyleX, and Next's own React Compiler pass on 6 client files. With `babel.config.js`, Babel runs on all 19 app files, including `proxy.ts`, route handlers and generated themes, plus one Next.js template. React Compiler output is the same (32 markers).
- Variant (b) renders the same: the kanban screenshots are byte-identical.

| Compared with `withStylex` on `main` | Our loader | Upstream |
|---|---|---|
| Mechanism | Turbopack rule, Babel with only the StyleX plugin, PostCSS plugin collects CSS | Same |
| Options | Written twice (loader and PostCSS) | Read from the PostCSS entry |
| Packages in `node_modules` | Never compiled | Compiled if listed in `transpilePackages` or discovered |
| File types, webpack | `.ts`, `.tsx`; no webpack | All JS and TS; webpack too |

Moving to `withStylex` is a config change: delete the loader and move the options into the PostCSS entry. Two things to pin at that moment: `styleResolution` (its default changes) and `debug: false`. The things that can break ours are Next's Turbopack rule syntax (`condition`, `foreign`) and StyleX option names.

### V6 Doctor

- `--json` path: `data.summary.warn` counts checks, not findings (always 0 or 1 for this one). The number of findings exists only in the message text: `data.checks[id=built-astryx-purity].message` = `"9 findings (Styling 9): …"`, five listed.
- The trigger is the text `stylex.create(`. Token-only styles still warn. `import { create }` or `import * as sx` avoids it completely.
- Doctor does **not** look for hex or px literals, so docs rule U4 ("doctor") is not enforced by it.
- There is no way to configure, allowlist or baseline a rule. `astryx.config` has `integrations`, `issuesUrl`, `hooks`, `debug`, `gapReport`, `discover`, `skills`, `experimental`. The docs say only: "0: no checks failed (warnings are allowed)" and "Each custom rule has a reason because no supported Astryx surface fits."

### V7 Dashboard bundle

`next analyze --output` and `followup/bundle.py`: 467 kB is 196 kB more than home. About two thirds of that is Recharts and its dependencies (d3, Redux Toolkit, immer, decimal.js, es-toolkit), and most of the rest is Astryx (Layer, Table, hooks, Layout). Load charts with a dynamic import.

## Part 2

### F1 Dark mode with a pre-paint script (`variants/pre-paint`)

The author's rewrite works: `curl -b gy-mode=dark` gives `<html … data-theme="dark">`. It deletes `x-middleware-next` and sets `x-middleware-rewrite`, and prerenders 51 pages (4.0 MB) instead of 23 (2.0 MB). The same URL returns dark or light HTML with `Cache-Control: s-maxage=31536000` and no `Vary: Cookie`.

The alternative: a constant inline script in `<head>` sets `data-theme` from the cookie. For "system" it sets nothing, because that is how Astryx represents it, and CSS follows the OS.

`followup/flash.mjs`: 6 combinations of cookie and OS setting, CPU slowed 6 times, scripts delayed 800 ms, every painted frame and every animation frame checked.

| Setup | Runs with a colour change |
|---|---|
| Proxy rewrite | 0 of 6 |
| Script, mode corrected in `useLayoutEffect` | **0 of 6** |
| Script, `useSyncExternalStore` | 1 of 6 |
| Script, `useEffect` | 4 of 6 |
| No script | 4 of 6 |

**The trap:** the script alone, as in the Next.js guide, still flashes. Astryx's `Theme` removes `data-theme` when it mounts with mode "system", which is what the static HTML has to start with. The provider must set the real mode in a layout effect.

Also checked: all pages `○`; no hydration or console errors in dev or production; the toggle updates cookie and DOM without a reload; "system" follows a live OS change; the mode survives navigation and a locale switch. `suppressHydrationWarning` on `<html>` is required (it covers that element's attributes only). A plain `<script>` logs a dev error on a locale switch; the guide's `InlineScript` helper does not.

**Content-Security-Policy** (`followup/csp.mjs`): the theme script is the same on every page, so it needs one hash. That is not the real problem. Next puts 12 or more inline scripts with page-specific content in every static page. With only the theme hash allowed, 12 are blocked and the page never hydrates. A nonce forces every page to render dynamically (Next.js docs), and `experimental.sri` did not remove them. A static page therefore needs `'unsafe-inline'` or a per-page hash list, with **either** dark-mode approach. Doc 03's "strict Content-Security-Policy" conflicts with static rendering and needs its own decision.

### F2 Tenant accent (`variants/tenant-host`)

- Author's version: the accent comes from a cookie, not the host. Accent pages render on first request, then `x-nextjs-cache: HIT`. The CSS is 220 kB raw, 11.8 kB gzip, 44 ms first time and 16 ms after, generated on every request, and cached only by the browser or a CDN.
- `variants/tenant-host`: the proxy maps the host to a `[tenant]` root param. The layout links `/api/tenant-theme/<accent>-<hash>.css`, where the hash covers accent, Astryx version and brand theme. `'use cache'` generates it once (one `GENERATE` line per accent, then about 2 ms). The browser gets the theme marked as built, so it does not inject a second copy.
- Result: 0 of 6 runs flash, for a prerendered tenant and for one unknown at build time. All pages stay static.
- Default: generate **on first request**. Tenants and accents change at runtime, so build time would need a deploy per brand change. Known tenants can still be prerendered.
- Limit: JavaScript that reads token values (`useTheme`) sees the brand theme's values, not the tenant's. Use CSS variables in charts.

### F3 StyleX in a workspace package (`variants/workspace`)

`packages/ui` can use StyleX, shipped as TypeScript source through `exports`.

| Setup | JS compiled | CSS present |
|---|---|---|
| Recommended config, only `turbopack.root` set to the workspace root | yes | **no, and no error** |
| + `"../../packages/*/src/**/*.{ts,tsx}"` in PostCSS `include` | yes | yes |
| Same + `transpilePackages` | yes | yes, no difference |
| Variant (b) with the same glob | yes | yes |
| StyleX `main` without / with the glob | yes | no / yes |
| Package copied into `node_modules` as TypeScript | build fails ("Unknown module type") | – |

With the glob, dev, build and hot reload (85 ms) work. Package styles land in the same `app` layers, above Astryx. App `xstyle` overrides the package, and the app can use the package's `defineVars`. Without the glob the package's Button loses even Astryx's background, because its class was replaced by one that has no CSS. Add an end-to-end check that one packaged component has its style.

## Part 3

**R1 StyleX: use our own loader, in the `a-loader-fixed` form.** It is the same mechanism as the coming `withStylex`, so it is the shortest path to it. Speed is not the reason. The reason is that a Babel config file puts every app file through Babel and would have to be undone later. When a release contains `@stylexjs/postcss-plugin/next`: delete the loader, move the options, re-run the checks here (override, `null` in dev and production, workspace package). If nobody wants to own 20 lines, (b) is a safe fallback.

**R2 Dark mode: the pre-paint script with the layout-effect correction.** It avoids flashes as well as the rewrite, with fewer pages, one HTML per URL that any cache may store, no Next internals, and it is the approach in the Next.js guide. Use the root param for the tenant instead, where the host makes caching safe. Keep `flash.mjs` as a test, because an Astryx change to `Theme` could bring the flash back.

**R3 Doctor gate: `node doctor-gate.mjs apps/web 1`** (`followup/doctor-gate.mjs`), after the build:

- Red on any `fail`, and any `warn` except `built-astryx-purity`.
- Red on any purity category other than `Styling` (raw elements, raw icons), and if files were not read.
- Red if `Styling` findings minus `stylex.create` calls minus the one `globals.css` import is above zero. That leaves inline `style`, `className` and extra stylesheets. No stored baseline is needed.
- Red if the message format changes.

Tested: green on the spike without the `dashboard` template; red with it (3 inline styles) and with a raw `<div>`. So inline styles in a template are replaced when it is added. Three lint rules must cover what doctor cannot see: hex and px literals, `import * as stylex` as the only allowed StyleX import form, and no `--` keys in `defineVars`.

## Not run

Vercel or any CDN, Safari, Firefox, webpack, `@stylexswc/nextjs-plugin`, `compiler: 'rust'`, Lighthouse, kanban drag and drop, and the report's `init --all` output, Suspense error table, bare-Next bundle size and `browserslist` savings.
