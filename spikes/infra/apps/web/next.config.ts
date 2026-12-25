import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  transpilePackages: ['@spike/contracts', '@spike/domain', '@spike/mock-api', '@spike/ui'],
  experimental: { optimizePackageImports: ['@astryxdesign/core'] },
};

export default nextConfig;
