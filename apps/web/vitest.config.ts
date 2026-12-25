import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.join(import.meta.dirname, 'src') } },
  test: {
    name: 'unit:web',
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
