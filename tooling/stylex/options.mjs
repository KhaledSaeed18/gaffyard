/**
 * StyleX settings shared by everything that compiles it: the app's Turbopack loader, PostCSS (which
 * collects the CSS) and the browser tests of `packages/ui`. Class names match only while all of them
 * use the same options.
 */

/**
 * @param {Record<string, string[]>} [aliases] import aliases of the package being compiled
 */
export function stylexBabelOptions(aliases = {}) {
  return {
    // `debug` adds the property name to the keys of compiled styles, so `xstyle` no longer replaces
    // the same property of Astryx's prebuilt styles. It follows `dev` when it is not stated, and both
    // are fixed instead of derived from NODE_ENV: development must resolve styles as production does.
    dev: false,
    debug: false,
    runtimeInjection: false,
    treeshakeCompensation: true,
    // The default of the next StyleX release differs, so it is stated.
    styleResolution: 'property-specificity',
    // Astryx's prebuilt classes have StyleX's default prefix `x`. With the same prefix, one of our
    // styles could restyle Astryx components elsewhere.
    classNamePrefix: 'gy',
    aliases,
    unstable_moduleResolution: { type: 'commonJS' },
  };
}

/**
 * @param {{ include: string[], exclude?: string[], aliases?: Record<string, string[]> }} settings `include` must cover
 *   every source folder that uses StyleX. A missing folder loses its CSS without any error.
 */
export function stylexPostcssOptions({ include, exclude = [], aliases }) {
  return {
    include,
    exclude,
    babelConfig: {
      babelrc: false,
      configFile: false,
      parserOpts: { plugins: ['typescript', 'jsx'] },
      plugins: [['@stylexjs/babel-plugin', stylexBabelOptions(aliases)]],
    },
    // Astryx's layers come first, so the project's own styles win without `!important`.
    useCSSLayers: { before: ['reset', 'astryx-base', 'astryx-theme'], prefix: 'app' },
  };
}
