# Gaffyard

A multi-tenant rental-house platform: Next.js on Meta's Astryx design system, in a pnpm monorepo.

- The rules in `docs/05-engineering-rules.md` are binding. Read them, `docs/03-architecture.md` and `docs/04-astryx-usage.md` before changing code.
- Never weaken a check to get green: no suppression comments, loosened types, deleted tests or lowered thresholds. Stop and report instead.
- Read version-matched docs before using an API: `node_modules/next/dist/docs/` in `apps/web` for Next.js, and the Astryx CLI for Astryx.
- Own styles are StyleX with Astryx tokens. A new workspace package that uses StyleX must be added to `include` in `apps/web/postcss.config.mjs`, or its CSS goes missing without an error.

## Commands

Run from the repository root:

| Command | What it does |
|---|---|
| `pnpm check` | Every quality gate, as in CI. Run it before each commit |
| `pnpm dev` | Development server on http://localhost:3300 |
| `pnpm test` | Unit and browser tests with the coverage gate |
| `pnpm lint`, `pnpm format` | Biome check; Biome with fixes applied |
| `pnpm lint:fixtures` | Proves that each custom lint rule still rejects its fixture |
| `pnpm exec astryx <command>` | Astryx CLI, for example `pnpm exec astryx component Money`. Never `npx astryx`, an unrelated package |

<!-- ASTRYX:START -->
Astryx v0.7.35 · 180 components
CLI: run every command as `pnpm exec astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";
  reset.css makes the page follow the OS light/dark setting. Existing app whose own colors don't follow it (no light-dark() or prefers-color-scheme): add :where(html:not([data-theme])) { color-scheme: light } after the imports, plus .dark { color-scheme: dark } if it puts .dark on <html>. A <Theme> doesn't change the app's own colors.

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then the xstyle prop / StyleX tokens. No raw hex/px.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any className=, style={{…}}, raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or the xstyle prop + a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump

INTEGRATIONS:
- `@gaffyard/ui`: Use Money from @gaffyard/ui for every monetary amount; never format currency by hand.
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
