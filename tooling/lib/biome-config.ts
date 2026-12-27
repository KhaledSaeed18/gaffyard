/**
 * Everything in `biome.json` that narrows where a rule applies, sets one below `error` or changes its
 * options, and the presets the other rules come from. The fixtures prove what the rules report, but
 * they cannot notice an exception for a path or a recommended rule they do not contain. So the
 * exceptions are listed here a second time, and a new one changes both files (doc 05, section 11).
 */
import { agreedListProblems } from './agreed-list.ts';

const agreedExceptions: readonly string[] = [
  'files.includes: **, !tooling/lint-fixtures, !tooling/boundary-fixtures, !apps/web/src/astryx-themes.ts, !apps/web/src/themes/gaffyard/gaffyard.*, !apps/web/public/mockServiceWorker.js, !**/*.md, !pnpm-lock.yaml, !pnpm-workspace.yaml',
  'no-style-props.grit: apps/web/src/**, packages/ui/**',
  'no-css-import.grit: apps/web/src/**, !apps/web/src/app/\\[tenant\\]/\\[locale\\]/layout.tsx, packages/ui/src/**, packages/ui/templates/**',
  'no-global-fetch.grit: apps/web/src/**, !apps/web/src/shared/api/api-client.ts, packages/**',
  'no-money-arithmetic.grit: apps/web/src/**, packages/**, !packages/domain/src/money.ts, !**/*.test.ts, !**/*.test.tsx',
  'no-locale-formatting.grit: apps/web/src/**, !apps/web/src/shared/i18n/**, packages/**',
  'no-hardcoded-copy.grit: apps/web/src/**/*.ts, apps/web/src/**/*.tsx, !apps/web/src/shared/i18n/messages/**, packages/ui/src/**/*.tsx, !**/*.test.ts, !**/*.test.tsx',
  'no-raw-html.grit: apps/web/src/**, packages/**',
  'no-raw-form.grit: apps/web/src/**, !apps/web/src/shared/form/form.tsx, packages/**',
  'no-cookie-store.grit: apps/web/src/**, packages/**',
  'no-document-cookie.grit: apps/web/src/**, !apps/web/src/shared/theme/color-mode-cookie.ts, !apps/web/src/shared/auth/mock/demo-user-cookie.ts, packages/**',
  'no-disabled-tests.grit: **/*.test.ts, **/*.test.tsx, apps/web/e2e/**',
  'linter.domains.next: recommended',
  'linter.domains.react: recommended',
  'linter.rules.preset: recommended',
  'linter.rules.nursery.useExhaustiveSwitchCases.options.requireExplicitCase: true',
  'linter.rules.suspicious.noUnknownAtRules.options.ignore.0: stylex',
  'overrides.0.includes: apps/web/src/**, packages/ui/**',
  'overrides.0.linter.rules.correctness.noRestrictedElements: error',
  'overrides.0.linter.rules.style.noInlineStyles: error',
  'overrides.0.linter.rules.style.noRestrictedGlobals: error',
  'overrides.1.includes: apps/web/src/shared/api/api-client.ts',
  'overrides.1.linter.rules.style.noRestrictedGlobals: error',
  'overrides.2.includes: apps/web/src/shared/i18n/**, packages/ui/src/Money.tsx',
  'overrides.2.linter.rules.style.noRestrictedGlobals: error',
  'overrides.3.includes: apps/web/src/features/*/index.ts',
  'overrides.3.linter.rules.performance.noBarrelFile: off',
  'overrides.4.includes: apps/web/src/shared/theme/inline-script.tsx',
  'overrides.4.linter.rules.correctness.noRestrictedElements: off',
  'overrides.4.linter.rules.security.noDangerouslySetInnerHtml: off',
  'overrides.5.includes: apps/web/src/shared/theme/color-mode-cookie.ts, apps/web/src/shared/auth/mock/demo-user-cookie.ts',
  'overrides.5.linter.rules.suspicious.noDocumentCookie: off',
];

export function biomeConfigProblems(config: unknown): string[] {
  return agreedListProblems(
    'biome.json',
    exceptions(config, []),
    agreedExceptions,
    'tooling/lib/biome-config.ts',
  );
}

/** The entries of these options each need a fixture, so `check-lint-fixtures.ts` notices a missing one. */
const optionsWithFixtures: ReadonlySet<string | undefined> = new Set([
  'elements',
  'deniedGlobals',
  'paths',
]);

/**
 * One line for each list of paths, each setting of an override, `extends`, `enabled: false`, each rule,
 * group or domain that is not `error`, and each rule option.
 */
function exceptions(value: unknown, path: readonly string[]): string[] {
  const key = path.at(-1);
  if (path.at(-2) === 'options' && optionsWithFixtures.has(key)) {
    return [];
  }
  if (Array.isArray(value) && (key === 'includes' || key === 'extends')) {
    return [`${path.join('.')}: ${value.join(', ')}`];
  }
  if (typeof value === 'object' && value !== null) {
    const isRule = 'level' in value;
    const plugin = 'path' in value ? String(value.path).split('/').slice(-1) : undefined;
    return Object.entries(value).flatMap(([name, child]) => {
      if (plugin && name === 'includes' && Array.isArray(child)) {
        return [`${plugin}: ${child.join(', ')}`];
      }
      return exceptions(child, isRule && name === 'level' ? path : [...path, name]);
    });
  }
  const isLoweredRule =
    path[0] === 'linter' &&
    (path[1] === 'rules' || path[1] === 'domains') &&
    (value !== 'error' || path.includes('options'));
  const isException =
    path[0] === 'overrides' ||
    key === 'extends' ||
    (key === 'enabled' && value === false) ||
    isLoweredRule;
  return isException ? [`${path.join('.')}: ${value}`] : [];
}
