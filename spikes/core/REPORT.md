# Phase 0 spike: core stack

Run on 2026-12-25, macOS arm64, Node 24.15.0, pnpm 12.30.1. Throwaway code; this report is the product.

"Setup a-loader", "a-main", "b" and so on are the StyleX setups in `variants/`; `sh variants/use.sh <name>` swaps them in. `src/` holds the recommended combination of everything.

## Summary

| # | Experiment | Verdict | Finding | Recommendation |
|---|---|---|---|---|
| E1 | Baseline, prebuilt CSS, `init --all`, templates | WORKS WITH CAVEAT | Builds and renders. `init --all` did not write `CLAUDE.md`. `kanban-board` fails the build until a StyleX compiler exists. | Create `CLAUDE.md` before running `init --all`. |
| E2a | StyleX, documented `withStylex` setup | **FAILS** as published | `Cannot find module '@stylexjs/postcss-plugin/next'`. It merged to StyleX `main` on 2026-12-16, after 0.19.2 shipped. | Do not plan on it until a release contains it. |
| E2a′ | Same idea, published packages plus our own 20-line loader | WORKS | Dev, build, start and hot reload pass. No Babel config file. | **Use this now**; replace with `withStylex` when released. |
| E2b | StyleX, Astryx example (`babel.config.js`) | WORKS | Dev, build, start and hot reload pass. `next/font` still works under Turbopack. | Fallback. |
| E3 | React Compiler | WORKS WITH CAVEAT | Dialog, TextInput and Table sort work. The `kanban-board` page component is silently skipped. | Turn on; check skips with `panicThreshold`. |
| E4 | Cache Components, Partial Prefetching, typed routes | WORKS WITH CAVEAT | Request data outside `<Suspense>` fails the build. Typed routes check almost nothing here. | Turn on; do not count on typed routes. |
| E5 | Themes, tenant accent, dark mode without flash | WORKS WITH CAVEAT | Reading the mode cookie in the root layout fails the build. Encoding it in an internal path works and keeps pages static. A runtime accent flashes unless the server sends its CSS. | Use the proxy rewrite in `src/proxy.ts`. |
| E6 | next-intl, `en`/`ar`, RTL | WORKS WITH CAVEAT | Root params work with Cache Components. Layout mirrors; Recharts does not. No theme font has Arabic letters. | Add an Arabic font and an RTL chart wrapper. |
| E7 | `astryx doctor` | WORKS WITH CAVEAT | 0 failures, 1 warning class. The official templates trigger it, and the exit code is still 0. | Change the "zero warnings" rule in docs 03 and 04. |
| E8 | Baselines | MEASURED | Home: 271 kB JS and 70 kB CSS, gzip. Bare Next and React: 134 kB JS. | Set budgets from these. |

## Versions

next 16.5.3, react and react-dom 19.3.1, typescript 6.0.3, @stylexjs/stylex, babel-plugin and postcss-plugin 0.19.2, @astryxdesign/core, cli, theme-neutral and theme-stone 0.7.35, next-intl 4.17.5, babel-plugin-react-compiler 1.0.0, @babel/core 7.29.7, recharts 3.11.3, @heroicons/react 2.2.0, playwright-core 1.66.1, @types/node 24.19.5, @types/react 19.3.4, @types/react-dom 19.3.0. `postcss`, `fast-glob`, `glob-parent` and `is-glob` are only for the `a-main` variant.

pnpm notes:

- Build scripts approved: **none**. `@parcel/watcher` and `@swc/core` (both from next-intl) asked to run scripts; both are denied in `allowBuilds` and everything works. Until they are listed, `pnpm add` exits with `ERR_PNPM_IGNORED_BUILDS`.
- pnpm added `minimumReleaseAgeExclude` entries for each `@astryxdesign/*@0.7.35` package by itself, because they were published the same day.

## E1 Baseline

`pnpm astryx init --all` in a folder with no agent files wrote exactly:

```
[ok] AI agent docs: AGENTS.md created (Astryx 0.7.35)
[ok] AI agent docs: GEMINI.md created
[ok] Theme template written -> theme.template.ts
```

Doc 04 section 8 expects `CLAUDE.md` too. In a scratch folder that already had a `CLAUDE.md`, the same command also printed `CLAUDE.md updated`. With `--features agents --agent claude` and no existing file, it wrote `.claude/CLAUDE.md`.

Rules in the generated block:

- Setup: import `reset.css` and `astryx.css`.
- Workflow: `astryx build "<idea>"`, then `astryx template`, then `astryx component <Name>` before using a component. Keep the template's frame, gap and padding.
- Run `astryx doctor --built <dir>` before delivery; do not deliver if it fails.
- No `<div>`. Dense data uses rows, not cards. `Badge` is for counts only.
- Style with component props first, then `xstyle` with tokens. No raw hex or px.
- Colours, density and changes to one kind of part go through the theme, never page by page or in `:root`.
- Self-check: replace any `className=`, `style={{}}`, raw `<div>`/`<span>`, imported `.css`, or hardcoded hex/px.

Without a compiler, `next build` fails, so this cannot reach production unnoticed:

```
Error occurred prerendering page "/kanban".
Error: Unexpected 'stylex.create' call at runtime. Styles must be compiled by '@stylexjs/babel-plugin'.
```

`next build` also rewrites `tsconfig.json`: it adds `allowJs` and `esModuleInterop` and reformats the file. Commit the result once.

## E2 StyleX

### Results

| Check | a (published) | a-main (StyleX `main` at 8aad6b6) | a-loader | b |
|---|---|---|---|---|
| `next build` | fails | passes | passes | passes |
| Dev and `next start`, kanban styled, no console errors | – | yes | yes | yes |
| App style beats Astryx, no `!important` | – | yes | yes | yes |
| Hot reload of a `stylex.create` edit | – | 113 ms | 124 ms | 122 ms |
| `next/font/local` | – | not run | works | works |
| Cold build, two runs | – | 5.18 s, 5.73 s | 5.90 s, 4.75 s | 5.35 s, 5.29 s |
| Cold build with 600 extra client components, compile phase | – | 4.1, 4.5, 4.6 s | 3.0, 3.0, 3.2 s | 5.0, 4.8, 4.7 s |
| Same, whole build | – | 11.7, 11.6, 11.3 s | 9.2, 9.9, 9.5 s | 12.8, 11.6, 12.5 s |

Setup (a) exactly as documented:

```
Error: Cannot find module '@stylexjs/postcss-plugin/next'
```

The published package has no `next` export and no `compiler` option. `a-main` is an unmodified copy of the plugin source from StyleX `main`, to show what the release should do.

The 600-component table was measured with React Compiler off on a quiet machine. With it on, the machine was busy (load 17 to 22), so only CPU time is comparable: a-loader 36.5 and 36.7 s, b 40.8 and 39.9 s. On the small app the setups are equal within noise. The a-loader numbers in the table were taken before its rule was narrowed to files that contain `@stylexjs/stylex`; the busy-machine numbers were taken after.

### Layer order

Built CSS, setup a-loader:

```
@layer reset,astryx-base,astryx-theme; @layer app.priority1{…}@layer app.priority2{…}
```

A destructive `Button` is styled in three layers, and the app wins over all of them:

```
reset        | :where(button, …)                         | rgba(0, 0, 0, 0)
astryx-base  | .x1pjz0fi:not(#\#):not(#\#):not(#\#)      | var(--color-error)
astryx-theme | .astryx-button[data-variant="destructive"] | var(--color-error-muted)
COMPUTED rgb(255, 196, 190) / with app xstyle rgb(1, 2, 3)
```

### Two traps

**1. `classNamePrefix` must be set.** Astryx's prebuilt classes use StyleX's default prefix, `x`. With the same prefix, an identical declaration gets an identical class name, and ours sits in a higher layer. `collision/page.tsx` styles an unrelated `<mark>` with `--color-error`; with prefix `x`, every destructive button changes colour:

```
app.priority4 | .x1pjz0fi | var(--color-error)
COMPUTED rgb(201, 48, 58)      <- should be rgb(255, 196, 190)
```

With prefix `g` the button is correct. The StyleX docs snippet does not set a prefix; Astryx's example uses `p`.

**2. Do not use `__dirname` in the PostCSS or StyleX options.** Turbopack evaluates the PostCSS config under a virtual `/ROOT`, so the `@/*` alias breaks for `*.stylex.ts` imports in every setup, including Astryx's example:

```
SyntaxError: …/override/page.tsx: Could not resolve the path to the imported file.
```

`process.cwd()` works.

### Recommendation

Use **a-loader**. It uses only published packages, adds no Babel config file, and its compile phase was about a third shorter than (b) at 600 components. The cost is a 20-line loader we own until `withStylex` is released. If we do not want to own it, (b) also passes everything here.

`next/font` is not a reason to choose: it works with a Babel config under Turbopack. The conflict in the Next.js and Astryx docs did not occur here; the Next.js docs tie it to webpack.

StyleX `main` also changes the default `styleResolution` to `application-order` (#2056). Set it explicitly when upgrading past 0.19.2.

## E3 React Compiler

`node checks/interactive.mjs`, dev and production, same output:

```
controlled input -> Hello Gaffer
dialog open -> Spike dialog | Dialog body
dialog closed via Escape
rows initial   [ 'Fresnel 650', 'C-stand', 'Alexa Mini' ]
rows rate asc  [ 'C-stand', 'Fresnel 650', 'Alexa Mini' ] ascending
rows rate desc [ 'Alexa Mini', 'Fresnel 650', 'C-stand' ] descending
problems []
```

The compiler ran: `memo_cache_sentinel` appears 28 times in the client chunks with it on, once with it off.

Skipped components are silent by default. `SPIKE_RC=strict pnpm build` (`panicThreshold: "all_errors"`) names the only one:

```
./src/app/kanban/page.tsx
ReactCompilerError: Error: Cannot access refs during render   (line 694, getColumnRef)
```

The board still works; it is just not memoised. `experimental.turbopackRustReactCompiler` also built and passed the same interaction check. Its build time was not separable from noise.

## E4 Flags

| Pattern | Result | Fix |
|---|---|---|
| `cookies()`, `await params`, uncached `fetch` in a page | build error, `blocking-prerender-dynamic` | Move the read into a child inside `<Suspense>` |
| `useSearchParams()` | build error, `blocking-prerender-client-hook` | Client child inside `<Suspense>` (applies to nuqs hooks) |
| `new Date()` rendered in a Client Component | build error, `blocking-prerender-current-time-client` | `<Suspense>`, or read it in an effect or handler |
| `export const dynamic` | build error: `not compatible with nextConfig.cacheComponents` | Remove it |
| `cookies()` in the root layout for `<html>` | build error | See E5; `<Suspense>` cannot wrap `<html>` |
| `partialPrefetching` left unset | warning | Set it to `true` |

The `<Suspense>` fix was built for cookies, params and search params; the first two become `◐` and search params stays `○`. The `fetch` and `new Date()` fixes come from the error text and were not built. `next build` stops at the first error; `next build --debug-prerender` lists them all with line numbers.

**Typed routes** barely help here. `next/link` with `/dashboard` is an error, because the real route starts with `/[look]/[locale]`. `/en/dashboard` passes only because it matches those two segments. next-intl's `Link` and Astryx's `Link` accept `/does-not-exist` without complaint. We need our own typed route helper.

## E5 Theming

### What needs a build

| Change | Runtime or build |
|---|---|
| Switch between added themes | Runtime; all of their CSS is already loaded |
| Light, dark, system | Runtime |
| Tenant accent with `themePalette` | Runtime, with a server stylesheet for first paint |
| Brand theme (`defineTheme`) | `astryx theme build`, then `theme add` |
| Adding a stock theme | `theme add` |

`theme build` wrote `gaffyard.css` (44.6 KB), `gaffyard.js`, `gaffyard.d.ts`, `gaffyard.css.d.ts` and `gaffyard.variants.d.ts` in `src/themes/gaffyard/`. `theme build --check` verifies they are current and can run in CI.

`theme add` generated `src/astryx-themes.ts`:

```ts
import {neutralTheme as _astryxTheme0} from "@astryxdesign/theme-neutral/built";
import "@astryxdesign/theme-neutral/theme.css";
import "@astryxdesign/theme-neutral/fonts.css";
// … stone …
import {gaffyardTheme as _astryxTheme2} from "./themes/gaffyard/gaffyard.js";
import "./themes/gaffyard/gaffyard.css";
export const themes = {"neutral": _astryxTheme0, "stone": _astryxTheme1, "gaffyard": _astryxTheme2} as const;
export const defaultThemeSlug: keyof typeof themes = "gaffyard";
```

- This module imports theme CSS and fonts itself, so `globals.css` must **not** import them. That contradicts the import order in doc 04 section 2.
- Every added theme's CSS loads on every page.
- The brand theme brings no fonts. Figtree loads only because `neutral` is also added.

### Dark mode on the server

Reading the cookie in the root layout, as doc 03 implies, fails the build:

```
Error: Route "/[locale]/collision": Next.js encountered uncached or runtime data during prerendering.
    at RootLayout (src/app/[locale]/layout.tsx:19:28)  > const jar = await cookies();
```

| Option | Dark HTML before scripts | Page rendering |
|---|---|---|
| `export const instant = false` on the root layout (`variants/cookie-layout/`) | yes | every page dynamic (`ƒ`) |
| **Proxy rewrites `/en/x` to `/dark/en/x`; the look is a root param (`src/`)** | yes | static (`○`) |
| Pre-paint inline script (the Next.js docs' advice) | no | not tested |

Proof for the recommended option, with `curl` and no scripts:

```
en no cookie       -> <html lang="en" dir="ltr">
en dark cookie     -> <html lang="en" dir="ltr" data-theme="dark"> <div … data-astryx-theme="gaffyard" … data-theme="dark">
ar dark cookie     -> <html lang="ar" dir="rtl" data-theme="dark"> …
cache headers      -> x-nextjs-cache: HIT … Cache-Control: s-maxage=31536000
```

In Chromium, computed colours are the same with JavaScript off and on. After switching mode in the browser, navigation did not reload the document, for both prefetched and unprefetched routes.

Costs: three times as many prerendered pages, and internal paths appear in route types. The response is cacheable while depending on a cookie, so a shared cache in front of the proxy would serve the wrong mode. This was not tested on Vercel.

### Tenant accent

Astryx injects runtime theme CSS only after hydration. Without help, the first paint uses Core's default blue:

```
dark+accent js=false  buttonBg rgb(1, 113, 227)     <- flash
dark+accent js=true   buttonBg rgb(165, 158, 250)
```

`src/app/api/tenant-theme/[accent]/route.ts` serves the same CSS from `generateThemeCSS`, linked in `<head>`. Both cases then give `rgb(165, 158, 250)`.

- A palette theme's CSS is 218 KB raw, 11.5 KB gzip, against 43 KB for a normal theme. Do not inline it. Generating it took about 50 ms once in Node.
- The browser still injects its own copy after hydration, and dev logs a "using runtime style injection" warning.
- The spike takes the accent from a cookie, so anyone can create unlimited cache entries. In the product, take it from the tenant record.

## E6 i18n and RTL

- Locale is read with `locale()` from `next/root-params`, in the layout and in next-intl's `request.ts`. `generateStaticParams` is required. No `setRequestLocale`, and no conflict with Cache Components.
- `/` redirects to `/ar` or `/en` by `Accept-Language`. An unknown page returns 404.
- The shipped catalog is `ar-SA`. Registered under that key with locale `ar`, it silently falls back to English. Register it as `messages={{ ar: arSA }}`:

```
ar    [ 'ar-SA' ] -> Go to next page
ar    [ 'ar' ]    -> الانتقال إلى الصفحة التالية
```

Mirroring on the dashboard at 1280 px (`node checks/rtl.mjs`, screenshots in `evidence/`):

| | en | ar |
|---|---|---|
| `dir` / computed direction | ltr / ltr | rtl / rtl |
| First table column | 24–184 | 1096–1256 |
| Last table column | 1136–1256 | 24–144 |
| Dialog close button | Close | إغلاق |

Problems visible in `evidence/dashboard-ar-rtl.png`:

- Recharts does not mirror. The time axis still runs left to right and the y-axis labels overlap the lines.
- Unisolated numbers are reordered: "27.3 k" shows as "k 27.3" and "-8.7%" as "8.7%-". Format through `Intl` or isolate them.
- The `neutral` and `stone` themes ship Latin fonts only, so Arabic text falls back to a system font.

## E7 Doctor

```
pnpm astryx doctor            pass: 25, warn: 0, fail: 0, info: 11
pnpm astryx doctor --built .  pass: 27, warn: 1, fail: 0, info: 11   (exit 0)
[warn] built-astryx-purity - Source uses Astryx well - 9 findings (Styling 9)
```

The one class is `built-astryx-purity`, with two kinds of finding: "a `stylex.create` declaration" and "an inline `style`". The message lists five of the nine; three are inline styles in the untouched `dashboard` template and one is `stylex.create` in the untouched `kanban-board` template. "Zero warnings" is therefore impossible with those templates. Warnings do not change the exit code, so a gate must read `--json`.

## E8 Baselines

`next build` no longer prints first-load sizes. `node checks/sizes.mjs` adds up the scripts and stylesheets in each page's HTML (kB, gzip in brackets):

| Route | JS | CSS |
|---|---|---|
| `/en` | 897 (271) | 495 (70) |
| `/en/themes` | 933 (282) | 495 (70) |
| `/en/override` | 946 (285) | 495 (70) |
| `/en/playground` | 1194 (376) | 495 (70) |
| `/en/kanban` | 1269 (400) | 495 (70) |
| `/en/dashboard` (Recharts) | 1548 (467) | 495 (70) |

Where the home page's JS goes, gzip: 134 kB is Next and React alone, 14.6 kB is the client palette generator, 11.3 kB is the Arabic catalog (sent to English users too). Loading the last two on demand should save about 26 kB; that was not built.

CSS: `astryx.css` dominates at 326 (52). Neutral and stone with fonts are 114 (11), gaffyard is 51 (5), and our own StyleX is 1.7 (0.8). A `browserslist` of Chrome 125, Safari 17.5 and Firefox 125 stops Next lowering `light-dark()`: 495 (70) becomes 446 (69), and the theme checks still pass.

## Recommended configuration

`next.config.ts`, as in this folder, without the `SPIKE_RC` switch:

```ts
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  reactCompiler: true,
  experimental: { optimizePackageImports: ["@astryxdesign/core"] },
};
export default withStylex(withNextIntl(nextConfig));
```

`postcss.config.cjs`, `stylex.options.cjs`, `stylex-loader.cjs` and `stylex.next.cjs`: copy from this folder. The key parts are:

```js
// stylex.options.cjs
classNamePrefix: "g",
aliases: { "@/*": [path.join(process.cwd(), "src/*")] },
// postcss.config.cjs
useCSSLayers: { before: ["reset", "astryx-base", "astryx-theme"], prefix: "app" },
// stylex.next.cjs
"*.{ts,tsx}": { condition: { all: [{ not: "foreign" }, { content: /@stylexjs\/stylex/ }] }, loaders: [/* stylex-loader.cjs */] },
```

`globals.css` (theme CSS and fonts come from `astryx-themes.ts`):

```css
@import "@astryxdesign/core/reset.css";
@import "@astryxdesign/core/astryx.css";

@stylex;
```

## Surprises and risks

1. The StyleX setup that doc 03 chose is not in any published release.
2. Without `classNamePrefix`, one app style can recolour Astryx components elsewhere, with no error.
3. `__dirname` breaks StyleX aliases under Turbopack.
4. A cookie-driven `<html data-theme>` in the layout conflicts with Cache Components.
5. A runtime tenant accent flashes unless the server sends its CSS, and that CSS is 218 KB raw.
6. Charts and Arabic fonts need work that Astryx does not cover.
7. Typed routes give false confidence with next-intl and Astryx links.
8. "Zero doctor warnings" conflicts with the official templates.
9. The proxy rewrite edits next-intl's response through Next's internal `x-middleware-rewrite` and `x-middleware-next` headers. Retest it on every Next.js upgrade.

## Not verified

- Anything on Vercel: proxy rewrite with CDN caching, preview builds.
- Browsers other than headless Chromium (cached build 1255; playwright-core 1.66.1 expects 1260). No Safari or Firefox.
- The pre-paint script option for dark mode.
- `@stylexswc/nextjs-plugin`, which the Astryx docs suggest for Next.js.
- `withStylex` with `compiler: 'rust'`, and any webpack build.
- A Content-Security-Policy.
- StyleX in a workspace package (`packages/ui`): the loader and `include` cover only this app's `src`.
- Kanban drag and drop, keyboard behaviour, accessibility and Lighthouse.
- Build times in CI. Local timings are from a shared machine.
