import { defineConfig } from 'vitest/config';
import { domainCoverage } from './tooling/vitest/domain-coverage.ts';

export default defineConfig({
  test: {
    projects: ['{apps,packages}/*/vitest.config.ts', 'tooling/vitest.config.ts'],
    coverage: domainCoverage('packages/domain/'),
  },
});
