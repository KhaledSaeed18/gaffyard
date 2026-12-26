/**
 * The jobs that a pull request has to pass, a second time (doc 05, section 11). `main` requires one
 * status, `Check`, so a small change of this file could let a pull request in with a red gate: a step
 * that may fail, a result that is written down instead of read, or a job that nobody waits for.
 */
const file = '.github/workflows/ci.yml';

const agreedWorkflow = `name: CI
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: ci-\${{ github.event_name == 'pull_request' && github.ref || github.sha }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}
jobs:
  gates:
    name: Gates
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version-file: .node-version
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @gaffyard/ui exec playwright install --with-deps chromium
      - id: check
        run: pnpm check
      - name: Offer the differences for download
        if: failure() && steps.check.outcome == 'failure'
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: picture-differences
          path: |
            apps/web/test-results
            packages/ui/.vitest
          include-hidden-files: true
          if-no-files-found: ignore
          retention-days: 7
      - name: Take the pictures again
        id: pictures
        if: failure() && steps.check.outcome == 'failure'
        run: pnpm pictures:update
      - name: Offer them for download
        if: failure() && steps.pictures.outcome == 'success'
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: pictures-linux
          path: |
            apps/web/e2e/pictures/linux
            packages/ui/test/pictures/linux
          retention-days: 7
  lighthouse:
    name: Lighthouse
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version-file: .node-version
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @gaffyard/ui exec playwright install --with-deps chromium
      - run: pnpm lighthouse
  check:
    name: Check
    if: always()
    needs: [gates, lighthouse]
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - env:
          GATES: \${{ needs.gates.result }}
          LIGHTHOUSE: \${{ needs.lighthouse.result }}
        run: test "$GATES" = success && test "$LIGHTHOUSE" = success
`;

/** Without comments and empty lines, which change nothing. */
const linesOf = (text: string) => text.split('\n').filter((line) => !/^\s*(?:#|$)/.test(line));

export function workflowProblems(read: (file: string) => string): string[] {
  const found = linesOf(read(file));
  const agreed = linesOf(agreedWorkflow);
  const index = Array.from({ length: Math.max(found.length, agreed.length) }).findIndex(
    (_, line) => found[line] !== agreed[line],
  );
  return index === -1
    ? []
    : [
        `${file}: expected "${agreed[index] ?? 'the end'}", found "${found[index] ?? 'the end'}" (tooling/lib/ci-workflow.ts)`,
      ];
}
