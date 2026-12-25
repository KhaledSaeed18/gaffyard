module.exports = {
  plugins: {
    "@stylexjs/postcss-plugin": {
      // In the monorepo add "../../packages/ui/src/**/*.{ts,tsx}": a missing glob drops that package's CSS with no error.
      include: ["src/**/*.{ts,tsx}"],
      babelConfig: {
        babelrc: false,
        configFile: false,
        parserOpts: { plugins: ["typescript", "jsx"] },
        plugins: [["@stylexjs/babel-plugin", require("./stylex.options.cjs")]],
      },
      useCSSLayers: { before: ["reset", "astryx-base", "astryx-theme"], prefix: "app" },
    },
  },
};
