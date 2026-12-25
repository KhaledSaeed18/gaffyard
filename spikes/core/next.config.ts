import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withStylex } from "./stylex.next.cjs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // This spike is a standalone package inside the repo's worktree.
  turbopack: { root: __dirname },
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  reactCompiler: process.env.SPIKE_RC === "strict" ? { panicThreshold: "all_errors" } : process.env.SPIKE_RC !== "off",
  experimental: { optimizePackageImports: ["@astryxdesign/core"] },
};

export default withStylex(withNextIntl(nextConfig));
