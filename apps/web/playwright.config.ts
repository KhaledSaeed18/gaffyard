import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:3300';

/** Runs against the production build in `.next`: `pnpm build` comes first (Turborepo does this). */
export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    // The hosts of the demo tenants have no DNS entry. The browser sends them as they are.
    launchOptions: { args: ['--host-resolver-rules=MAP *.example 127.0.0.1'] },
  },
  webServer: {
    command: 'pnpm start',
    url: baseURL,
    env: { DEFAULT_TENANT: 'northlight' },
    reuseExistingServer: false,
  },
});
