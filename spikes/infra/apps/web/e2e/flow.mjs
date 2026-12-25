// Headless walk through the locations screen. Usage: node e2e/flow.mjs <msw|route>
import { chromium } from 'playwright';

const host = process.argv[2];
const url = 'http://localhost:3200/';
const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
const problems = [];
page.on(
  'console',
  (m) =>
    ['error', 'warning'].includes(m.type()) &&
    problems.push(`${m.type()}: ${m.text().slice(0, 300)}`),
);
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 300)}`));
page.on('response', async (r) => {
  if (r.url().includes('/api/v1/'))
    console.log(
      `  ${r.request().method()} ${r.status()} fromServiceWorker=${r.fromServiceWorker()} ${new URL(r.url()).search}`,
    );
});
const firstCell = () => page.locator('tbody tr').first().locator('td').first().innerText();
const step = async (name, fn) => {
  const v = await fn();
  console.log(`${name}: ${v ?? 'ok'}`);
};

await page.goto(url);
await step('table renders', async () => {
  await page.getByRole('table').waitFor({ timeout: 30_000 });
  return firstCell();
});
await step('worker', () =>
  page.evaluate(
    async () =>
      (await navigator.serviceWorker.getRegistrations()).map((r) => r.active?.scriptURL).join() ||
      'none',
  ),
);
await step('sort in URL', async () => {
  await page.getByRole('button', { name: 'Sort Z to A' }).click();
  await page.waitForURL(/sort=-name/);
  await page.getByRole('cell', { name: 'Tanta' }).waitFor();
  return `${new URL(page.url()).search} first=${await firstCell()}`;
});
await step('cursor in URL', async () => {
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForURL(/cursor=/);
  return new URL(page.url()).search;
});
await step('deep link reload', async () => {
  await page.reload();
  await page.getByRole('table').waitFor();
  return `${new URL(page.url()).search} first=${await firstCell()}`;
});
await step('client validation', async () => {
  await page.getByLabel('Code').fill('ca');
  await page.getByRole('button', { name: 'Add location' }).click();
  await page.getByText('Use three capital letters').first().waitFor();
  await page.getByText('Enter at least 2 characters').first().waitFor();
  return 'both field errors shown';
});
await step('server field error', async () => {
  await page.getByLabel('Name').fill('Cairo East');
  await page.getByLabel('Code').fill('CAI');
  await page.getByRole('button', { name: 'Add location' }).click();
  await page.getByText('Code CAI is already used').first().waitFor();
  return page
    .getByLabel('Code')
    .evaluate(
      (el) =>
        `invalid=${el.getAttribute('aria-invalid')} describedby=${document.getElementById(el.getAttribute('aria-describedby')?.split(' ').at(-1))?.textContent}`,
    );
});
await step('recover and create', async () => {
  await page.getByLabel('Name').fill('Zagazig');
  await page.getByLabel('Code').fill('ZAG');
  await page.getByRole('button', { name: 'Add location' }).click();
  await page.getByText('13 locations').waitFor();
  return page
    .getByLabel('Name')
    .inputValue()
    .then((v) => `form reset, name="${v}"`);
});
await step('survives reload', async () => {
  await page.goto(url);
  await page.getByRole('table').waitFor();
  return page.getByText(/\d+ locations/).innerText();
});
if (host === 'msw')
  await step('reset', async () => {
    await page.getByRole('button', { name: 'Reset demo data' }).click();
    await page.getByText('12 locations').waitFor();
    await page.reload();
    await page.getByRole('table').waitFor();
    return page.getByText(/\d+ locations/).innerText();
  });
console.log(
  'console problems:',
  problems.length ? `\n  ${[...new Set(problems)].join('\n  ')}` : 'none',
);
await browser.close();
