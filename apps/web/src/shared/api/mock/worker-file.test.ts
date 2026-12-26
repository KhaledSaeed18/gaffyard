import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { expect, it } from 'vitest';

it('serves the worker of the installed version of MSW', () => {
  const installed = createRequire(import.meta.url).resolve('msw/mockServiceWorker.js');
  const served = path.join(import.meta.dirname, '../../../../public/mockServiceWorker.js');
  // After an update: `cp node_modules/msw/lib/mockServiceWorker.js public/` in apps/web.
  expect(readFileSync(served, 'utf8') === readFileSync(installed, 'utf8')).toBe(true);
});
