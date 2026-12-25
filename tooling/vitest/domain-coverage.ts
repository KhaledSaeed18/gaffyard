import type { CoverageOptions } from 'vitest/node';

/**
 * The `packages/domain` coverage gate (doc 05, section 8). Vitest reads coverage settings only from
 * the config a run starts from, so the package config and the root config both take them from here.
 */
export function domainCoverage(packageRoot: string): CoverageOptions {
  return {
    provider: 'v8',
    include: [`${packageRoot}src/**/*.ts`],
    exclude: [`${packageRoot}src/**/*.test.ts`],
    reporter: ['text'],
    thresholds: { branches: 100, functions: 100, lines: 100, statements: 100 },
  };
}
