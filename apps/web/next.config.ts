import path from 'node:path';
import type { NextConfig } from 'next';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';
import { securityHeaders } from './security-headers';
import { stylexAliases } from './stylex-aliases.mjs';
import './src/env';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  reactCompiler: true,
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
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
