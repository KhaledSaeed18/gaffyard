const path = require("node:path");

/** StyleX compiler options, shared by the JS loader and the CSS collector so class names match. */
module.exports = {
  dev: process.env.NODE_ENV !== "production",
  runtimeInjection: false,
  treeshakeCompensation: true,
  // Astryx's prebuilt classes use StyleX's default prefix "x"; ours must differ (see REPORT).
  classNamePrefix: process.env.SPIKE_CLASS_PREFIX ?? "g",
  aliases: { "@/*": [path.join(process.cwd(), "src/*")] },
  unstable_moduleResolution: { type: "commonJS" },
};
