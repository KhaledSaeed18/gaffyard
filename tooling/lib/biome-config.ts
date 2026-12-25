/**
 * Everything in `biome.json` that narrows where a rule applies. The fixtures prove what the rules
 * report at their own paths, but they cannot notice an exception for a path they do not contain. So
 * the exceptions are listed here a second time, and a new one changes both files (doc 05, section 11).
 */
const agreedExceptions: readonly string[] = [
  'files.includes: **, !tooling/lint-fixtures, !tooling/boundary-fixtures, !apps/web/src/astryx-themes.ts, !**/*.md, !pnpm-lock.yaml, !pnpm-workspace.yaml',
  'no-style-props.grit: apps/web/src/**, packages/ui/**',
  'no-css-import.grit: apps/web/src/**, !apps/web/src/app/layout.tsx, packages/ui/src/**, packages/ui/templates/**',
  'no-global-fetch.grit: apps/web/src/**, !apps/web/src/shared/api/api-client.ts, packages/**',
  'no-money-arithmetic.grit: apps/web/src/**, packages/**, !packages/domain/src/money.ts, !**/*.test.ts, !**/*.test.tsx',
  'no-locale-formatting.grit: apps/web/src/**, !apps/web/src/shared/i18n/**, packages/**',
  'no-disabled-tests.grit: **/*.test.ts, **/*.test.tsx, apps/web/e2e/**',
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
];

export function biomeConfigProblems(config: unknown): string[] {
  const found = exceptions(config, []);
  return [
    ...found
      .filter((line) => !agreedExceptions.includes(line))
      .map(
        (line) => `biome.json: "${line}" is not in the agreed list in tooling/lib/biome-config.ts`,
      ),
    ...agreedExceptions
      .filter((line) => !found.includes(line))
      .map((line) => `biome.json: expected "${line}" (tooling/lib/biome-config.ts)`),
  ];
}

/** One line for each list of paths, each setting of an override, `extends` and `enabled: false`. */
function exceptions(value: unknown, path: readonly string[]): string[] {
  const key = path.at(-1);
  if (key === 'options') {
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
  const isException =
    path[0] === 'overrides' || key === 'extends' || (key === 'enabled' && value === false);
  return isException ? [`${path.join('.')}: ${value}`] : [];
}
