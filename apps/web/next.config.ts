import path from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';
import { securityHeaders } from './security-headers';
import { parseServerEnv } from './src/env.schema';
import { stylexAliases } from './stylex-aliases.mjs';

const { SITE_URL, MOCK_API_HOST } = parseServerEnv(process.env);

const nextConfig: NextConfig = {
  // Written into the code wherever it reads `process.env.<name>`.
  env: { NEXT_PUBLIC_SITE_URL: SITE_URL, NEXT_PUBLIC_MOCK_API_HOST: MOCK_API_HOST },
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
    // The default is 20 kB. Turbopack then gives the page and the 404 page of its layout a copy each of
    // the code they share, 16 kB after gzip on every page, to save six or seven requests. Of the sizes
    // that were tried, 6,000 was the best for all pages together. Measure again at every upgrade of
    // Next.js (DEC-42).
    turbopackChunking: { minChunkSize: 6000 },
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

export default createNextIntlPlugin('./src/shared/i18n/request.ts')(nextConfig);
