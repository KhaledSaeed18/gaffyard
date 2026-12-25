import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*/vitest.config.ts'],
    // Coverage settings of a project are ignored in a root run, so the gate is repeated here.
    coverage: {
      provider: 'v8',
      include: ['packages/domain/src/**/*.ts'],
      reporter: ['text'],
      thresholds: {
        'packages/domain/src/**': { branches: 100, functions: 100, lines: 100, statements: 100 },
      },
    },
  },
});
