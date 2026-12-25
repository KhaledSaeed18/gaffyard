const path = require("node:path");

module.exports = {
  compiler: "babel",
  include: ["src/**/*.{js,jsx,ts,tsx}"],
  dev: process.env.NODE_ENV !== "production",
  treeshakeCompensation: true,
  classNamePrefix: process.env.SPIKE_CLASS_PREFIX ?? "g",
  aliases: { "@/*": [path.join(process.cwd(), "src/*")] },
  unstable_moduleResolution: { type: "commonJS" },
  useCSSLayers: { before: ["reset", "astryx-base", "astryx-theme"], prefix: "app" },
};
