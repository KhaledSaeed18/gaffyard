/**
 * TEMPORARY stand-in for `withStylex` from `@stylexjs/postcss-plugin/next`, which is merged in the
 * StyleX repository but not in any release up to 0.19.2. It compiles StyleX in the few files that
 * import it and leaves everything else to Next.js, without a `babel.config.*` file.
 *
 * To remove it, once a release contains `@stylexjs/postcss-plugin/next`:
 *   1. wrap the config in `next.config.ts` with `withStylex` and delete its `turbopack.rules` entry;
 *   2. delete this file, and `@babel/core` and `@types/babel__core` from this package;
 *   3. keep the options in `tooling/stylex/options.mjs`: the prefix, `debug: false` and
 *      `styleResolution` must not change;
 *   4. run `pnpm check`. The production style test fails if either package loses its CSS.
 */
const { transformAsync } = require('@babel/core');
const stylexPlugin = require('@stylexjs/babel-plugin');

/**
 * The part of the webpack loader API that is used here.
 *
 * @typedef {object} LoaderContext
 * @property {string} resourcePath
 * @property {() => object} getOptions
 * @property {() => (error: unknown, code?: string, map?: unknown) => void} async
 */

/**
 * @this {LoaderContext}
 * @param {string} source
 * @param {import('@babel/core').TransformOptions['inputSourceMap']} [sourceMap]
 */
module.exports = function stylexTurbopackLoader(source, sourceMap) {
  const callback = this.async();
  transformAsync(source, {
    filename: this.resourcePath,
    babelrc: false,
    configFile: false,
    sourceMaps: true,
    ...(sourceMap && { inputSourceMap: sourceMap }),
    parserOpts: {
      plugins: this.resourcePath.endsWith('.ts') ? ['typescript'] : ['typescript', 'jsx'],
    },
    // The options come from next.config.ts, so that they are part of Turbopack's cache key. If this
    // file read them itself, a changed option would leave old class names in the cache.
    plugins: [[stylexPlugin, this.getOptions()]],
  }).then(
    (result) => callback(null, result?.code ?? source, result?.map),
    (error) => callback(error),
  );
};
