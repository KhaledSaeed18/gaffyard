import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { tenants } from '@gaffyard/mock-api/tenants';
import { expect, test } from '@playwright/test';

/** A list of all tenants in the scripts would tell every visitor who the customers are (DEC-36). */
test('the scripts for the browser contain no data of a tenant', () => {
  const folder = path.join(import.meta.dirname, '../.next/static');
  const scripts = globSync('**/*.js', { cwd: folder })
    // The list of prerendered paths, which has the slugs (DEC-34). Next.js writes it.
    .filter((file) => !file.endsWith('_ssgManifest.js'))
    .map((file) => readFileSync(path.join(folder, file), 'utf8'))
    .join('\n');
  // Proof that these are the scripts of the app.
  expect(scripts).toContain('gy-mode');
  const secrets = tenants.flatMap(({ id, name, hosts, theme }) => [
    id,
    name,
    ...hosts,
    theme.accent,
  ]);
  expect(secrets.filter((text) => scripts.toLowerCase().includes(text.toLowerCase()))).toEqual([]);
});
