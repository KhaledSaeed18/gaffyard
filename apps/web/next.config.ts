import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';
import { stylexBabelOptions } from '../../tooling/stylex/options.mjs';
import { securityHeaders } from './security-headers';
import { parseServerEnv } from './src/env.schema';
import { stylexAliases } from './stylex-aliases.mjs';

const { SITE_URL } = parseServerEnv(process.env);

// Astryx exports neither its version nor its package.json.
const astryxPackage: { version: string } = JSON.parse(
  readFileSync(
    path.join(import.meta.dirname, 'node_modules/@astryxdesign/core/package.json'),
    'utf8',
  ),
);

const nextConfig: NextConfig = {
  // Written into the code wherever it reads `process.env.<name>`.
  env: { NEXT_PUBLIC_SITE_URL: SITE_URL, ASTRYX_VERSION: astryxPackage.version },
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
