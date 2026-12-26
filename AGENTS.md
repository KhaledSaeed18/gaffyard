# Gaffyard

A multi-tenant rental-house platform: Next.js on Meta's Astryx design system, in a pnpm monorepo.

- The rules in `docs/05-engineering-rules.md` are binding. Read them, `docs/03-architecture.md` and `docs/04-astryx-usage.md` before changing code.
- Never weaken a check to get green: no suppression comments, loosened types, deleted tests or lowered thresholds. Stop and report instead.
- Before any UI change, in `apps/web` or `packages/ui`, read the Astryx guide in `apps/web/AGENTS.md`. `astryx init` keeps it current.
- Read version-matched docs before using an API: `apps/web/node_modules/next/dist/docs/` for Next.js, and the Astryx CLI for Astryx. Never write either from memory.
- Own styles are StyleX with Astryx tokens. A new workspace package that uses StyleX must be added to `include` in `apps/web/postcss.config.mjs`, or its CSS goes missing without an error.

## Commands

Run from the repository root:

| Command | What it does |
|---|---|
| `pnpm check` | Every quality gate but Lighthouse. Run it before each commit |
| `pnpm lighthouse` | Loading times of the production build on a slowed-down phone. CI requires both |
| `pnpm dev` | Development server on http://localhost:3300 |
| `pnpm test` | Unit and browser tests with the coverage gate |
| `pnpm lint`, `pnpm format` | Biome check; Biome with fixes applied |
| `pnpm lint:fixtures`, `pnpm depcruise:fixtures`, `pnpm test:tooling` | Prove that the gates still reject what they should |
| `pnpm themes:build` | Builds the brand theme again after a change of its source; the result is committed |
| `pnpm pictures:update` | Takes the pictures of pages and components again after a change that can be seen (doc 05, section 8) |
| `pnpm pictures:download <run id>` | Copies the pictures for Linux that a failed run of CI took |
| `pnpm exec astryx <command>` in `apps/web` | Astryx CLI, for example `pnpm exec astryx component Money`. Never `npx astryx`, an unrelated package |
