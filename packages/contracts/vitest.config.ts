import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'unit:contracts',
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
