const path = require("node:path");

module.exports = {
  plugins: {
    "@stylexjs/postcss-plugin": {
      compiler: "babel",
      include: ["src/**/*.{js,jsx,ts,tsx}"],
      dev: process.env.NODE_ENV !== "production",
      treeshakeCompensation: true,
      aliases: { "@/*": [path.join(process.cwd(), "src/*")] },
      unstable_moduleResolution: { type: "commonJS" },
      useCSSLayers: { before: ["reset", "astryx-base", "astryx-theme"] },
    },
  },
};
