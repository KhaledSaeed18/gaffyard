# Gaffyard

Gaffyard is a multi-tenant platform for cinema and AV equipment rental houses. Each rental house gets a public storefront, a customer portal, an operations console and a back office under its own brand. It is built on Meta's Astryx design system, client side first: the front end runs against a mock API that follows the real contract, and the server comes later.

## Status

Planning and the technical spikes of the foundation milestone (M0) are complete. The workspace and its quality gates are in place; the product screens come next.

## Development

You need Node.js 24.15 or later and pnpm 12 (`corepack enable` picks the pinned version).

```sh
pnpm install
pnpm --filter @gaffyard/ui exec playwright install chromium   # once, for the browser tests
pnpm dev                                                      # http://localhost:3300
pnpm check                                                    # every quality gate but the next one
pnpm lighthouse                                               # loading times; CI requires both
```

`localhost` shows the default tenant. The two demo tenants are on http://northlight.localhost:3300 and http://sahra.localhost:3300.

A production build needs `DEFAULT_TENANT` and, outside Vercel, `NEXT_PUBLIC_SITE_URL`; see `apps/web/.env.example`. A build with `NEXT_PUBLIC_MOCK_API_HOST=route-handler` has a mock API that anyone who reaches the server can write to. Start it with `pnpm --filter @gaffyard/web start --hostname localhost`, which nothing enforces: without the option it listens on the whole network.

| Path | Content |
|---|---|
| `apps/web` | The Next.js application |
| `packages/contracts` | Zod schemas shared by the client and the API |
| `packages/domain` | Business rules in plain TypeScript |
| `packages/mock-api` | The mock API and the seed data of the demo tenants |
| `packages/ui` | Product components, registered as an Astryx integration |
| `tooling` | Scripts, lint plugins and shared settings behind `pnpm check` and `pnpm lighthouse` |

## Documentation

- [01 — Product specification](docs/01-product-spec.md): what is being built, for whom, and what is out of scope.
- [02 — Domain model](docs/02-domain-model.md): vocabulary, records, lifecycles, availability, pricing and permissions.
- [03 — Architecture](docs/03-architecture.md): stack, repository layout, API contract, mock API, tenancy, authentication, state and CI.
- [04 — Astryx usage](docs/04-astryx-usage.md): packages, theming, the template for each screen, custom gaps and the agent workflow.
- [05 — Engineering rules](docs/05-engineering-rules.md): the binding rules, how each is enforced, and the definition of done.
- [06 — Roadmap](docs/06-roadmap.md): milestones M0 to M8 with exit criteria.
- [07 — Decisions, evidence and open points](docs/07-decisions.md): decisions, name clearance, what was verified, risks and sources.

## License

No license has been granted yet. All rights are reserved.
