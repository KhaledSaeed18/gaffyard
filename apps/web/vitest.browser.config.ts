import path from 'node:path';
import { transformAsync } from '@babel/core';
import stylexPlugin from '@stylexjs/babel-plugin';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import reactCompiler from 'babel-plugin-react-compiler';
import { defineConfig } from 'vitest/config';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';
import { compileAsApp } from '../../tooling/vitest/compile-as-app.ts';
import { stylexAliases } from './stylex-aliases.mjs';

/**
 * Component tests, `*.test.tsx`, in a real browser and against the mock API behind its service worker.
 * Vite serves `public/`, and with it the worker.
 */
export default defineConfig({
  root: import.meta.dirname,
  plugins: [
    // StyleX has to be compiled, or the components of `packages/ui` do not start.
    compileAsApp({
      transform: transformAsync,
      plugins: [reactCompiler, [stylexPlugin, stylexBabelOptions(stylexAliases)]],
      include: /\/(?:apps\/web|packages\/ui)\/src\/.*\.tsx?$/,
    }),
    react(),
  ],
  resolve: {
    alias: {
      '@': path.join(import.meta.dirname, 'src'),
      // As Next.js does on the server. The tests take the catalogues from a module for the server.
      'server-only': path.join(import.meta.dirname, 'node_modules/server-only/empty.js'),
    },
  },
  optimizeDeps: {
    // Found only when a test loads it, and Vite would then start the page again in the middle of a test.
    include: ['next/dynamic', 'react/compiler-runtime'],
    // Search on every run, as CI does. The last result is kept when a new test brings a new import, and
    // the page then starts again too, with a second React in it.
    force: true,
  },
  // As `next.config.ts` does.
  define: { 'process.env.NEXT_PUBLIC_MOCK_API_HOST': JSON.stringify('service-worker') },
  test: {
    name: 'browser:web',
    include: ['src/**/*.test.tsx'],
    setupFiles: ['./test/styles.ts', './src/shared/testing/setup.ts'],
    // The files share the database of one origin.
    fileParallelism: false,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
      screenshotFailures: false,
    },
  },
});
