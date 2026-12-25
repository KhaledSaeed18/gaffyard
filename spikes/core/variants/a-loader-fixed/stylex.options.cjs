const path = require("node:path");

/** StyleX compiler options, shared by the JS loader and the CSS collector so class names match. */
module.exports = {
  dev: process.env.NODE_ENV !== "production",
  // dev implies debug, and debug renames the style keys, so in dev `stylex.props` no longer merges with Astryx's prebuilt
  // styles (`xstyle={{ backgroundColor: null }}` removes the colour in production only).
  debug: false,
  runtimeInjection: false,
  treeshakeCompensation: true,
  // Astryx's prebuilt classes use StyleX's default prefix "x"; ours must differ (see REPORT.md).
  classNamePrefix: "g",
  aliases: { "@/*": [path.join(process.cwd(), "src/*")] },
  unstable_moduleResolution: { type: "commonJS" },
};
