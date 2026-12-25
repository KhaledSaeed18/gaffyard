import { defineConfig } from 'vitest/config';
import { domainCoverage } from '../../tooling/vitest/domain-coverage.ts';

export default defineConfig({
  test: {
    name: 'unit:domain',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: domainCoverage(''),
  },
});
