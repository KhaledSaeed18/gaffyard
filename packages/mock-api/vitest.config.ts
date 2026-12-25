import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'unit:mock-api',
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
