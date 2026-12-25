module.exports = {
  plugins: {
    "@stylexjs/postcss-plugin": {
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
