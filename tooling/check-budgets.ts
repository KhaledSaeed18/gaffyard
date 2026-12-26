/**
 * Performance budgets (rule P2, DEC-37). Runs in the app folder after `next build`, for every page that
 * the build lists. Of a prerendered page it adds up the scripts and stylesheets in the HTML, which is
 * what a browser loads first, and the font files that its stylesheets allow for its language; of any
 * other page, the scripts and stylesheets that Next.js's manifests list for it. Scripts that a page
 * loads later, on an interaction, do not count. The budgets are in `lib/page-budgets.ts` and are
 * decisions: raise one only with a new decision record.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import {
  budgetProblems,
  firstLoadAssets,
  fontFiles,
  isErrorShell,
  languageOf,
  type Measurement,
  manifestAssets,
  pageEntries,
} from './lib/budgets.ts';
import { budgets } from './lib/page-budgets.ts';
import { type ProductionServer, startProductionServer } from './lib/production-server.ts';
import { report } from './lib/repository-files.ts';

const output = '.next';
const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(path.join(output, file), 'utf8'));

const gzipSize = (content: Uint8Array) => gzipSync(content, { level: 9 }).length;
const sum = (sizes: readonly number[]) => sizes.reduce((total, size) => total + size, 0);
const fileSizes = (files: readonly string[]) =>
  sum(files.map((file) => gzipSize(readFileSync(path.join(output, file)))));

/** A route handler, such as the stylesheet of a tenant, has no file in the build: ask the server. */
async function read(url: string, server: () => Promise<ProductionServer>): Promise<Uint8Array> {
  const { pathname } = new URL(url, 'http://localhost');
  return pathname.startsWith('/_next/')
    ? readFileSync(path.join(output, pathname.slice('/_next/'.length)))
    : await (await server()).read(url);
}

async function pageWeight(html: string, server: () => Promise<ProductionServer>) {
  const { js, css } = firstLoadAssets(html);
  const scripts: Uint8Array[] = [];
  for (const url of js) {
    scripts.push(await read(url, server));
  }
  const stylesheets: Uint8Array[] = [];
  const fonts: Uint8Array[] = [];
  // Together, because the names of the fonts are in one stylesheet and the files in another.
  let styles = '';
  for (const url of css) {
    const content = await read(url, server);
    stylesheets.push(content);
    styles += Buffer.from(content)
      .toString('utf8')
      .replace(/url\((["']?)(?!["']?data:)([^"')]+)\1\)/g, (_match, _quote, file) => {
        return `url(${new URL(file, new URL(url, 'http://localhost')).pathname})`;
      });
  }
  const language = languageOf(html);
  // Only an error page has no language. A real page without one has no font, which its budget rejects.
  for (const url of language ? fontFiles(styles, language) : []) {
    fonts.push(await read(url, server));
  }
  return {
    js: sum(scripts.map(gzipSize)),
    css: sum(stylesheets.map(gzipSize)),
    font: sum(fonts.map(({ length }) => length)),
  };
}

/** The prerendered HTML of the build by route. A page with nothing to prerender has an empty file. */
function prerenderedPages(): { route: string; name: string; html: string }[] {
  const { routes, dynamicRoutes } = JSON.parse(
    readFileSync(path.join(output, 'prerender-manifest.json'), 'utf8'),
  );
  const sources: Record<string, { srcRoute?: string; fallbackSourceRoute?: string }> = {
    ...routes,
    ...dynamicRoutes,
  };
  return Object.entries(sources).flatMap(([name, { srcRoute, fallbackSourceRoute }]) => {
    const file = path.join(output, 'server/app', `${name}.html`);
    const html = existsSync(file) ? readFileSync(file, 'utf8') : '';
    return html === '' ? [] : [{ route: srcRoute ?? fallbackSourceRoute ?? name, name, html }];
  });
}

/** The file is a script that adds the references of its page to `globalThis.__RSC_MANIFEST`. */
function clientReferences(entry: string): unknown {
  const context: { globalThis?: object; __RSC_MANIFEST?: unknown } = {};
  context.globalThis = context;
  const file = path.join(output, 'server/app', `${entry}_client-reference-manifest.js`);
  runInNewContext(readFileSync(file, 'utf8'), context);
  return context.__RSC_MANIFEST;
}

async function measure(
  entries: ReturnType<typeof pageEntries>,
  server: () => Promise<ProductionServer>,
): Promise<Measurement[]> {
  const measurements: Measurement[] = [];
  for (const { route, name, html } of prerenderedPages()) {
    const source = isErrorShell(html) ? 'error shell' : 'html';
    const weight = await pageWeight(html, server);
    measurements.push({ route, name, source, language: languageOf(html), weight });
  }
  for (const { entry, route } of entries) {
    if (!measurements.some((page) => page.route === route && page.source === 'html')) {
      const buildManifest = readJson(path.join('server/app', entry, 'build-manifest.json'));
      const { js, css } = manifestAssets(buildManifest, clientReferences(entry));
      const weight = { js: fileSizes(js), css: fileSizes(css) };
      measurements.push({ route, name: route, source: 'manifests', weight });
    }
  }
  return measurements;
}

if (existsSync(path.join(output, 'BUILD_ID'))) {
  let started: Promise<ProductionServer> | undefined;
  const server = () => {
    started ??= startProductionServer();
    return started;
  };
  try {
    const entries = pageEntries(
      readJson('server/app-paths-manifest.json'),
      readJson('app-path-routes-manifest.json'),
    );
    const measurements = await measure(entries, server);
    const sizes = measurements.map(
      ({ name, source, weight }) =>
        `${name}: ${weight.js} bytes js, ${weight.css} bytes css, ${weight.font ?? 'unknown'} bytes font (${source})`,
    );
    report(
      budgetProblems(
        entries.map(({ route }) => route),
        measurements,
        budgets,
      ),
      `Within the budgets, after gzip:\n${sizes.join('\n')}`,
    );
  } finally {
    (await started)?.stop();
  }
} else {
  report(['There is no production build in .next: run `pnpm build` first'], '');
}
