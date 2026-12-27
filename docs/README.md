# Gaffyard — project plan

A multi-tenant platform for cinema and AV equipment rental houses, built to showcase and stress Meta's Astryx design system at production quality. Client side first, against a mock API that behaves like the real one; server later.

Status: planning and the M0 technical spikes are complete; the repository was bootstrapped on 2026-12-25. M0 PR 1 adds the workspace and its quality gates, with a placeholder page and no product screens yet. Spike results are in doc 07 section 6 and the decisions they led to in section 5. The product name is Gaffyard; its screening is recorded in doc 07 section 3, "Name clearance".

| Doc | Read it for |
|---|---|
| [01 — Product specification](01-product-spec.md) | What is being built, for whom, and what is out of scope |
| [02 — Domain model](02-domain-model.md) | Vocabulary, records, lifecycles, availability, pricing, release rules, permissions |
| [03 — Architecture](03-architecture.md) | Stack, repository layout, contract, mock API, tenancy, auth, state, CI, status of the M0 spike list, how to add a feature |
| [04 — Astryx usage](04-astryx-usage.md) | Packages, theming, the template chosen for every screen, custom gaps, agent workflow |
| [05 — Engineering rules](05-engineering-rules.md) | The binding rules and how each is enforced; definition of done |
| [06 — Roadmap](06-roadmap.md) | Milestones M0–M8 with exit criteria |
| [07 — Decisions, evidence and open points](07-decisions.md) | Owner decisions, engineering decisions, M0 spike results, what was verified and how, risks, sources |

The owner accepted the defaults on 2026-12-25 with two exceptions: the name, which became Gaffyard after name clearance, and the repository, which is public instead of the private default. Doc 07 records both.
