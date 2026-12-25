// Edits a mock handler while the page is open. Usage: node e2e/hmr.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const file = new URL('../../../packages/mock-api/src/locations.ts', import.meta.url);
const original = readFileSync(file, 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
let loads = 0;
page.on('load', () => loads++);
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 200)));
const workers = [];
page.on('console', (m) => {
  if (/MSW/.test(m.text())) workers.push(m.text().slice(0, 60));
});
await page.goto('http://localhost:3200/');
await page.getByRole('table').waitFor();
await page.evaluate(() => {
  window.__marker = 'same document';
});
await page.getByLabel('Name').fill('typed before edit');
const total = async () =>
  page.evaluate(() =>
    fetch('/api/v1/locations?limit=1')
      .then((r) => r.json())
      .then((b) => b.total),
  );
console.log('total before edit', await total());
try {
  for (const n of [500, 600]) {
    const viaUi = process.argv[2] === 'ui';
    writeFileSync(file, original.replace('total: sorted.length,', `total: ${n},`));
    let seen;
    const t = Date.now();
    while (Date.now() - t < 8000) {
      seen = await total();
      if (seen === n) break;
      await page.waitForTimeout(100);
    }
    if (viaUi) {
      await page.waitForTimeout(500);
      await page.getByRole('button', { name: /^Sort/ }).click();
      await page.waitForTimeout(1200);
      console.log(
        `  after a UI request: UI ${await page.getByText(/\d+ locations/).innerText()}; raw fetches ${await Promise.all(Array.from({ length: 5 }, total))}`,
      );
    }
    console.log(
      `edit to ${n}: handler returns ${seen} after ${Date.now() - t} ms; UI: ${await page.getByText(/\d+ locations/).innerText()}`,
    );
  }
} finally {
  writeFileSync(file, original);
}
await page.waitForTimeout(1500);
console.log(
  'total after revert',
  await total(),
  '| page loads',
  loads,
  '| marker',
  await page.evaluate(() => window.__marker),
  '| input',
  JSON.stringify(await page.getByLabel('Name').inputValue()),
  '| [MSW] enabled messages',
  workers.filter((w) => /enabled/.test(w)).length,
);
await browser.close();
