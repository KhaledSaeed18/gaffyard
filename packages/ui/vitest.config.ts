import path from 'node:path';
import { transformAsync } from '@babel/core';
import stylexPlugin from '@stylexjs/babel-plugin';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import reactCompiler from 'babel-plugin-react-compiler';
import { defineConfig } from 'vitest/config';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';
import { guardPictures } from '../../tooling/visual/guards.ts';
import {
  pictureBrowser,
  pictureBrowserArguments,
  vitestComparison,
  vitestPictures,
} from '../../tooling/visual/settings.ts';
import { compileAsApp } from '../../tooling/vitest/compile-as-app.ts';

export default defineConfig({
  plugins: [
    // `postcss.config.mjs` puts the CSS into `test/stylex.css`.
    compileAsApp({
      transform: transformAsync,
      plugins: [reactCompiler, [stylexPlugin, stylexBabelOptions()]],
      include: /\/packages\/ui\/(?:src|templates|test)\/.*\.tsx?$/,
    }),
    react(),
    guardPictures(),
  ],
  optimizeDeps: {
    // The compiler adds this import, so the search for dependencies in the source does not find it.
    include: ['react/compiler-runtime'],
    // Search on every run, as CI does. A new import that is not in the last result reloads the page,
    // and every test fails.
    force: true,
  },
  test: {
    ...vitestPictures,
    name: 'browser:ui',
    include: ['{src,test}/**/*.test.tsx'],
    setupFiles: ['./test/setup.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        contextOptions: pictureBrowser,
        launchOptions: { args: [...pictureBrowserArguments] },
      }),
      instances: [{ browser: 'chromium' }],
      screenshotFailures: false,
      expect: {
        toMatchScreenshot: {
          ...vitestComparison,
          resolveScreenshotPath: ({ root, arg, ext, platform }) =>
            path.join(root, 'test/pictures', platform, `${arg}${ext}`),
        },
      },
    },
  },
});
