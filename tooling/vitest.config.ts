import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'unit:tooling',
    environment: 'node',
    include: ['*.test.ts', 'lib/*.test.ts'],
  },
});
