import path from 'node:path';
import { transformAsync } from '@babel/core';
import stylexPlugin from '@stylexjs/babel-plugin';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import reactCompiler from 'babel-plugin-react-compiler';
import { defineConfig, type Plugin } from 'vitest/config';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';
import { guardPictures } from '../../tooling/visual/guards.ts';
import {
  pictureBrowser,
  pictureBrowserArguments,
  vitestComparison,
  vitestPictures,
} from '../../tooling/visual/settings.ts';

const packageRoot = import.meta.dirname;

/**
 * Compiles as the app does: with the React Compiler, because a component that only works without it is
 * broken in the app, and with StyleX. `postcss.config.mjs` puts the CSS into `test/stylex.css`.
 */
function compileAsApp(): Plugin {
  return {
    name: 'gaffyard:compile-as-app',
    enforce: 'pre',
    async transform(code, id) {
      if (!/^\/(?:src|templates|test)\/.*\.tsx?$/.test(id.replace(packageRoot, ''))) {
        return null;
      }
      const result = await transformAsync(code, {
        filename: id,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        parserOpts: { plugins: ['typescript', 'jsx'] },
        plugins: [reactCompiler, [stylexPlugin, stylexBabelOptions()]],
      });
      return result?.code ? { code: result.code, map: result.map ?? null } : null;
    },
  };
}

export default defineConfig({
  plugins: [compileAsApp(), react(), guardPictures()],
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
