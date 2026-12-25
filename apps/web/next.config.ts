import path from 'node:path';
import type { NextConfig } from 'next';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';
import { securityHeaders } from './security-headers';
import { parseServerEnv } from './src/env.schema';
import { stylexAliases } from './stylex-aliases.mjs';

const { SITE_URL } = parseServerEnv(process.env);

const nextConfig: NextConfig = {
  // Written into the code wherever it reads `process.env.<name>`.
  env: { NEXT_PUBLIC_SITE_URL: SITE_URL },
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  reactCompiler: true,
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
  // After the files, before the pages. The proxy leaves out this folder, so a name that is not in it
  // would reach the page `[tenant]/[locale]`, whose 404 Next.js stores for each path (DEC-34).
  rewrites: async () => ({
    beforeFiles: [],
    afterFiles: [{ source: '/_next/static/:path*', destination: '/api/_next/static/:path*' }],
    fallback: [],
  }),
  // `next dev` must not write its own blocks into AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    optimizePackageImports: ['@astryxdesign/core'],
  },
  turbopack: {
    root: path.join(import.meta.dirname, '../..'),
    rules: {
      '*.{ts,tsx}': {
        condition: { all: [{ not: 'foreign' }, { content: /@stylexjs\/stylex/ }] },
        loaders: [
          {
            loader: path.join(import.meta.dirname, 'stylex-turbopack-loader.cjs'),
            options: stylexBabelOptions(stylexAliases),
          },
        ],
      },
    },
  },
};

export default nextConfig;
