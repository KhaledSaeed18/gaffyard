const next = require("./vendor/stylex-postcss-plugin-main/src/next.js");

module.exports = {
  withStylex: (config) => next.withStylex(config, require("./stylex.options.cjs")),
};
