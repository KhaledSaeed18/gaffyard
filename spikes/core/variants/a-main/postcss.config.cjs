const path = require("node:path");

module.exports = {
  plugins: {
    // cwd, not __dirname: Turbopack evaluates this file under a virtual "/ROOT" directory.
    [path.join(process.cwd(), "vendor/stylex-postcss-plugin-main/src/index.js")]: require("./stylex.options.cjs"),
  },
};
