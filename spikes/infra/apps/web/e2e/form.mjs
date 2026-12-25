import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();
let posts = 0;
page.on('request', (r) => {
  if (r.method() === 'POST' && r.url().includes('/api/')) posts++;
});
await page.goto('http://localhost:3200/');
const code = page.getByLabel('Code'),
  name = page.getByLabel('Name');
await name.fill('Cairo East');
await code.fill('CAI');
await code.press('Enter');
const invalid = () => code.getAttribute('aria-invalid');
await page.waitForFunction(
  () => document.querySelector('input[name=code]')?.getAttribute('aria-invalid') === 'true',
);
console.log(
  'Enter submits; server error shown, focus on',
  await page.evaluate(() => document.activeElement?.getAttribute('name')),
);
await code.press('Backspace');
await page.waitForTimeout(300);
console.log('after typing in the field: aria-invalid =', await invalid());
await code.fill('QQQ');
await name.fill('Quseir');
posts = 0;
await page.getByRole('button', { name: 'Add location' }).dblclick();
await page.waitForTimeout(800);
console.log('double click sent POSTs:', posts);
await browser.close();
