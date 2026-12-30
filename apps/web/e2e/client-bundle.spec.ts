import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { themePresetSchema } from '@gaffyard/contracts/tenant';
import { demoUsers } from '@gaffyard/mock-api/demo-users';
import { tenants } from '@gaffyard/mock-api/tenants';
import { expect, test } from '@playwright/test';
import { ar } from '../src/shared/i18n/messages/ar';
import { en } from '../src/shared/i18n/messages/en';

/** The scripts of a folder of the build, as one text. */
function scriptsIn(folder: string): string {
  const root = path.join(import.meta.dirname, '../.next', folder);
  return (
    globSync('**/*.js', { cwd: root })
      // The list of prerendered paths, which has the slugs (DEC-34). Next.js writes it.
      .filter((file) => !file.endsWith('_ssgManifest.js'))
      .map((file) => readFileSync(path.join(root, file), 'utf8'))
      .join('\n')
  );
}

/** Everything the browser can load. */
function clientScripts(): string {
  const scripts = scriptsIn('static');
  // Proof that these are the scripts of the app.
  expect(scripts).toContain('gy-mode');
  return scripts;
}

/** A list of all tenants in the scripts would tell every visitor who the customers are (DEC-36). */
test('the scripts for the browser contain no data of a tenant', () => {
  const scripts = clientScripts();
  const secrets = tenants.flatMap((tenant) => [
    tenant.id,
    tenant.name,
    ...tenant.hosts,
    tenant.theme.accent,
    // The module has those of every tenant (DEC-59).
    ...demoUsers(tenant).map(({ name }) => name),
  ]);
  expect(secrets.filter((text) => scripts.toLowerCase().includes(text.toLowerCase()))).toEqual([]);
});

/**
 * No catalogue is part of the budget (DEC-39). A feature with client components gets its texts with the
 * page, in one language (DEC-45).
 */
test('the scripts for the browser contain no message catalogue', () => {
  const scripts = clientScripts();
  const copy = [en, ar].flatMap(({ home, notFound, areas, error, locations, apiErrors }) => [
    home.tagline,
    home.exampleRental,
    notFound.description,
    areas.ops.empty,
    error.description,
    locations.list.emptyDescription,
    apiErrors.version_conflict,
  ]);
  expect(copy.filter((text) => scripts.includes(text))).toEqual([]);
});

/**
 * Heavy components that a light one of ours replaces (DEC-52), by the name that React shows for them. One
 * import anywhere in the app can bring the code back to every page.
 */
const replaced = [
  ['Breadcrumbs', 'BreadcrumbItem'],
  ['TopNav', 'TopNavHeading'],
] as const;

test('the scripts for the browser contain no component that a light one replaces', () => {
  const scripts = clientScripts();
  for (const [folder, name] of replaced) {
    const source = path.join(
      import.meta.dirname,
      `../node_modules/@astryxdesign/core/dist/${folder}/${name}.js`,
    );
    const mark = new RegExp(`displayName ?= ?["'\`]${name}["'\`]`);
    // Proof that the component still has this name.
    expect(readFileSync(source, 'utf8')).toMatch(mark);
    expect(scripts.match(mark), name).toBeNull();
  }
});

/**
 * The server hands the browser the theme of the tenant with its icons. An import of a theme in client
 * code, even for one icon, would put the whole theme on every page (DEC-36).
 */
test('the scripts for the browser contain no theme', () => {
  const names = [...themePresetSchema.options, 'gothic'].join('|');
  // Both entries of a theme package have its name, the main one also that of its colours for code.
  const themeNames = (scripts: string) =>
    [...scripts.matchAll(new RegExp(`\\bname:\\s*["'\`](?:astryx-)?(?:${names})["'\`]`, 'g'))].map(
      ([found]) => found,
    );
  expect(themeNames(clientScripts())).toEqual([]);
  // Proof that a theme in the scripts would be found: the server makes the themes.
  expect(themeNames(scriptsIn('server')).length).toBeGreaterThanOrEqual(
    themePresetSchema.options.length,
  );
});
