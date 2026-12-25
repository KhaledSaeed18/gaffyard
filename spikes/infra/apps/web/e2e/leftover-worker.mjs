// Same browser profile, first an MSW build, then a route build. Usage: node e2e/leftover-worker.mjs <profile-dir>
import { chromium } from 'playwright';

const context = await chromium.launchPersistentContext(process.argv[2]);
const page = await context.newPage();
page.on('response', (r) => {
  if (r.url().includes('/api/v1/'))
    console.log(`  ${r.status()} fromServiceWorker=${r.fromServiceWorker()}`);
});
await page.goto('http://localhost:3200/');
await page.getByRole('table').waitFor();
const state = await page.evaluate(async () => ({
  workers: (await navigator.serviceWorker.getRegistrations()).length,
  databases: (await indexedDB.databases()).map((d) => d.name),
}));
console.log(JSON.stringify(state));
await context.close();
