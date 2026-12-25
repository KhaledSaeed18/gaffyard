import { defineConfig, devices } from '@playwright/test';
import {
  pictureBrowser,
  pictureBrowserArguments,
  playwrightPictures,
} from '../../tooling/visual/settings.ts';

const baseURL = 'http://localhost:3300';
/** The hosts of the demo tenants have no DNS entry. The browser sends them as they are. */
const hostRule = '--host-resolver-rules=MAP *.example 127.0.0.1';

/** Runs against the production build in `.next`: `pnpm build` comes first (Turborepo does this). */
export default defineConfig({
  testDir: './e2e',
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['./e2e/count-reporter.ts']],
  ...playwrightPictures,
  snapshotPathTemplate: '{testDir}/pictures/{platform}/{arg}{ext}',
  projects: [
    // Compares the files of the build before and after, so nothing else may run at the same time.
    { name: 'server-cache', testMatch: 'server-cache.spec.ts' },
    {
      name: 'browser',
      testIgnore: ['server-cache.spec.ts', 'visual.spec.ts'],
      dependencies: ['server-cache'],
    },
    {
      name: 'visual',
      testMatch: 'visual.spec.ts',
      use: {
        contextOptions: pictureBrowser,
        launchOptions: { args: [hostRule, ...pictureBrowserArguments] },
      },
      dependencies: ['server-cache'],
      fullyParallel: true,
    },
  ],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    launchOptions: { args: [hostRule] },
  },
  webServer: {
    command: 'pnpm start',
    url: baseURL,
    env: { DEFAULT_TENANT: 'northlight' },
    reuseExistingServer: false,
  },
});
