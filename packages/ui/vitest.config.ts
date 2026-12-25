import { transformAsync } from '@babel/core';
import stylexPlugin from '@stylexjs/babel-plugin';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig, type Plugin } from 'vitest/config';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';

const packageRoot = import.meta.dirname;

/** Compiles StyleX as the app does. `postcss.config.mjs` puts the CSS into `test/stylex.css`. */
function stylex(): Plugin {
  return {
    name: 'gaffyard:stylex',
    enforce: 'pre',
    async transform(code, id) {
      if (
        !/^\/(?:src|test)\//.test(id.replace(packageRoot, '')) ||
        !code.includes('@stylexjs/stylex')
      ) {
        return null;
      }
      const result = await transformAsync(code, {
        filename: id,
        babelrc: false,
        configFile: false,
        sourceMaps: true,
        parserOpts: { plugins: ['typescript', 'jsx'] },
        plugins: [[stylexPlugin, stylexBabelOptions()]],
      });
      return result?.code ? { code: result.code, map: result.map ?? null } : null;
    },
  };
}

export default defineConfig({
  plugins: [stylex(), react()],
  test: {
    name: 'browser:ui',
    include: ['{src,test}/**/*.test.tsx'],
    setupFiles: ['./test/setup.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
      screenshotFailures: false,
    },
  },
});
