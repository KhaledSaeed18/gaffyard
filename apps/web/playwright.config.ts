import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:3300';

/** Runs against the production build in `.next`: `pnpm build` comes first (Turborepo does this). */
export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL },
  webServer: { command: 'pnpm start', url: baseURL, reuseExistingServer: false },
});
