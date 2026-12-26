import { defineConfig } from 'vitest/config';
import { vitestPictures } from './tooling/visual/settings.ts';
import { domainCoverage } from './tooling/vitest/domain-coverage.ts';

export default defineConfig({
  test: {
    ...vitestPictures,
    projects: ['{apps,packages}/*/vitest{,.browser}.config.ts', 'tooling/vitest.config.ts'],
    coverage: domainCoverage('packages/domain/'),
  },
});
