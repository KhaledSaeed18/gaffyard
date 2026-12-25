/**
 * Performance budgets (rule P2, DEC-37). Runs in the app folder after `next build`. Reads the HTML of
 * every prerendered page and adds up the scripts and stylesheets in it, which is what a browser loads
 * first; a script that the page loads later does not count. The numbers here are decisions: raise one
 * only with a new decision record.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { budgetProblems, firstLoadAssets, type Page, type Weight } from './lib/budgets.ts';
import { report } from './lib/repository-files.ts';

// About 5% above the measured size: 250.9 kB and 137.4 kB JavaScript. For CSS that is the size with the
// heaviest theme preset, 66.1 kB; the stylesheets of the demo tenants are lighter.
const budgets: Readonly<Record<string, Weight | 'error shell'>> = {
  '/[tenant]/[locale]': { js: 264_000, css: 70_000 },
  '/[tenant]/[locale]/[...path]': 'error shell',
  '/_not-found': { js: 145_000, css: 0 },
  '/_global-error': 'error shell',
};

const output = '.next';

function readPages(): Page[] {
  const { routes, dynamicRoutes } = JSON.parse(
    readFileSync(path.join(output, 'prerender-manifest.json'), 'utf8'),
  );
  const sources: Record<string, { srcRoute?: string; fallbackSourceRoute?: string }> = {
    ...routes,
    ...dynamicRoutes,
  };
  return Object.entries(sources).flatMap(([name, { srcRoute, fallbackSourceRoute }]) => {
    const file = path.join(output, 'server/app', `${name}.html`);
    // A route handler has no HTML, and the HTML of a page that has nothing to prerender is empty.
    const html = existsSync(file) ? readFileSync(file, 'utf8') : '';
    return html === '' ? [] : [{ name, route: srcRoute ?? fallbackSourceRoute ?? name, html }];
  });
}

/** A file of the build, or the prerendered response of a route handler, such as a tenant's theme. */
function assetFile(url: string): string {
  const [pathname = ''] = url.split('?');
  return pathname.startsWith('/_next/')
    ? path.join(output, pathname.slice('/_next/'.length))
    : path.join(output, 'server/app', `${pathname}.body`);
}

const size = (urls: readonly string[]) =>
  urls
    .map((url) => gzipSync(readFileSync(assetFile(url)), { level: 9 }).length)
    .reduce((sum, bytes) => sum + bytes, 0);

if (existsSync(path.join(output, 'BUILD_ID'))) {
  const pages = readPages().map((page) => {
    const { js, css } = firstLoadAssets(page.html);
    return { ...page, weight: { js: size(js), css: size(css) } };
  });
  const sizes = pages.map(
    ({ name, weight }) => `${name}: ${weight.js} bytes js, ${weight.css} bytes css`,
  );
  report(budgetProblems(pages, budgets), `Within the budgets, after gzip:\n${sizes.join('\n')}`);
} else {
  report(['There is no production build in .next: run `pnpm build` first'], '');
}
