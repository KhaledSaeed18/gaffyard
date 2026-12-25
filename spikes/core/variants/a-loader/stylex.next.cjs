module.exports = {
  withStylex: (config) => ({
    ...config,
    turbopack: {
      ...config.turbopack,
      rules: {
        ...config.turbopack?.rules,
        "*.{ts,tsx}": { condition: { all: [{ not: "foreign" }, { content: /@stylexjs\/stylex/ }] }, loaders: [require.resolve("./stylex-loader.cjs")] },
      },
    },
  }),
};
