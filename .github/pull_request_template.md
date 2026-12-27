## What and why

<!-- The change and its reason. Link the roadmap item or the decision (DEC-…). -->

## Evidence

<!-- Tests that cover it. For UI: screenshots in light and dark, left-to-right and right-to-left. -->

## Checklist

Tick what holds. Where something does not apply, write "n/a" and why. The rules are in `docs/05-engineering-rules.md`.

- [ ] `pnpm check` and `pnpm lighthouse` pass, or for a change that DEC-57 covers its shorter set does, and no check was weakened or suppressed
- [ ] One concern, under 400 changed lines without generated files and snapshots (in M1 also without the tests and seed data that DEC-57 names), or the reason is stated
- [ ] `packages/domain`: every branch that changed has a unit test
- [ ] New UI: the page starts from an Astryx template, or the reason is stated (U1)
- [ ] New UI: component tests cover loading, empty, error, partial and success states
- [ ] New UI: works at 360, 768 and 1280 px, by keyboard, and has no accessibility violations
- [ ] A missing or faulty capability of Astryx or another library is written down as a finding, and its workaround names it (U10)
- [ ] A changed journey has an end-to-end test in English and in Arabic
- [ ] Visual snapshots were changed on purpose
- [ ] Bundle and performance budgets hold
- [ ] Copy is in both locale catalogs
- [ ] New dependencies are justified (G6)
- [ ] Docs match the change, including deviations from a rule or decision

## Not done or not verified

<!-- What a reviewer should know. "Nothing" is a valid answer. -->
