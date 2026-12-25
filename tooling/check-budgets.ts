/**
 * Performance budgets (rule P2, DEC-37). Runs in the app folder after `next build`, for every page that
 * the build lists. Of a prerendered page it adds up the scripts and stylesheets in the HTML, which is
 * what a browser loads first; of any other page, those that Next.js's manifests list for it. Scripts
 * that a page loads later, on an interaction or through `dynamic`, do not count. The numbers here are
 * decisions: raise one only with a new decision record.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import {
  type Budget,
  budgetProblems,
  firstLoadAssets,
  isErrorShell,
  type Measurement,
  manifestAssets,
  pageEntries,
} from './lib/budgets.ts';
import { type ProductionServer, startProductionServer } from './lib/production-server.ts';
import { report } from './lib/repository-files.ts';

// About 5% above the measured size: 251.1, 201.7 and 137.4 kB JavaScript. For the CSS of the home page
// that is the size with the heaviest theme preset, 66.1 kB; the demo tenants are lighter. The manifests
// do not have the stylesheet of the tenant (about 10 kB), so the CSS of the 404 page is without it.
const budgets: Readonly<Record<string, Budget>> = {
  '/[tenant]/[locale]': { js: 264_000, css: 70_000 },
  '/[tenant]/[locale]/[...path]': { js: 212_000, css: 58_500, from: 'manifests' },
  '/_not-found': { js: 145_000, css: 0 },
  '/_global-error': 'error shell',
};

const output = '.next';
const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(path.join(output, file), 'utf8'));

const gzipSize = (content: Uint8Array) => gzipSync(content, { level: 9 }).length;
const sum = (sizes: readonly number[]) => sizes.reduce((total, size) => total + size, 0);
const fileSizes = (files: readonly string[]) =>
  sum(files.map((file) => gzipSize(readFileSync(path.join(output, file)))));

/** A route handler, such as the stylesheet of a tenant, has no file in the build: ask the server. */
async function urlSizes(urls: readonly string[], server: () => Promise<ProductionServer>) {
  const sizes: number[] = [];
  for (const url of urls) {
    const [pathname = ''] = url.split('?');
    sizes.push(
      pathname.startsWith('/_next/')
        ? fileSizes([pathname.slice('/_next/'.length)])
        : gzipSize(await (await server()).read(url)),
    );
  }
  return sum(sizes);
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
    const { js, css } = firstLoadAssets(html);
    const weight = { js: await urlSizes(js, server), css: await urlSizes(css, server) };
    measurements.push({ route, name, source: isErrorShell(html) ? 'error shell' : 'html', weight });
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
        `${name}: ${weight.js} bytes js, ${weight.css} bytes css (${source})`,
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
