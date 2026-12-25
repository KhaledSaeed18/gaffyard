module.exports = {
  withStylex: (config) => ({
    ...config,
    turbopack: {
      ...config.turbopack,
      rules: {
        ...config.turbopack?.rules,
        "*.{ts,tsx}": {
          condition: { all: [{ not: "foreign" }, { content: /@stylexjs\/stylex/ }] },
          // Options travel as loader options so they are part of Turbopack's cache key. When the loader required them
          // itself, a changed option left stale class names in the dev cache while the CSS was already new.
          loaders: [{ loader: require.resolve("./stylex-loader.cjs"), options: require("./stylex.options.cjs") }],
        },
      },
    },
  }),
};
