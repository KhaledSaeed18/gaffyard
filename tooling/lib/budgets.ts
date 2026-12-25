/** Bytes after gzip, for what a page loads before anyone interacts with it (rule P2). */
interface Weight {
  readonly js: number;
  readonly css: number;
}

/** Font files are compressed already, so these are the bytes of the files themselves. */
interface PageWeight extends Weight {
  readonly font: number;
}

/**
 * How a route is checked. A route without HTML in the build must say so here, so that it is a visible
 * decision and not an oversight of the gate.
 *
 * - `PageWeight`: every prerendered page of the route, by the scripts and stylesheets in its HTML and
 *   the fonts in its stylesheets.
 * - `byLanguage`: the same with a budget for each `lang`, because some languages need more.
 * - `from: 'manifests'`: the route has no HTML of its own in the build, because it is rendered on
 *   request or ends in `notFound()`. Next.js's manifests say what it loads.
 * - `'error shell'`: only the empty page that Next.js sends when rendering failed. Not measured, so it
 *   is for `/_global-error` alone. A page that ends in `notFound()` still loads its scripts.
 */
export type Budget =
  | PageWeight
  | { readonly byLanguage: Readonly<Record<string, PageWeight>> }
  | (Weight & { readonly from: 'manifests' })
  | 'error shell';

export interface Measurement {
  /** The route, such as `/[tenant]/[locale]`. */
  readonly route: string;
  /** The page, such as `/northlight/en`, or the route again when the manifests were read. */
  readonly name: string;
  readonly source: 'html' | 'error shell' | 'manifests';
  /** The `lang` of the HTML. */
  readonly language?: string;
  /** The manifests do not say which fonts a page can load. */
  readonly weight: Weight & Partial<PageWeight>;
}

/** Next.js sends this instead of a page whose rendering ended with `notFound()` or an error. */
export function isErrorShell(html: string): boolean {
  return html.includes('<html id="__next_error__"');
}

/** The URLs of the scripts and stylesheets in the HTML, without scripts for old browsers. */
export function firstLoadAssets(html: string): { js: string[]; css: string[] } {
  const tags = [...html.matchAll(/<(?:script|link)\b[^>]*>/g)].map(([tag]) => tag);
  const urls = (kind: RegExp) => {
    const found = tags
      .filter((tag) => kind.test(tag) && !/\snomodule\b/i.test(tag))
      .flatMap((tag) => /\s(?:src|href)="([^"]+)"/.exec(tag)?.[1] ?? []);
    return [...new Set(found)];
  };
  return {
    js: urls(/^<script|\sas="script"|\srel="modulepreload"/),
    css: urls(/\srel="stylesheet"/),
  };
}

export function languageOf(html: string): string {
  return /<html\b[^>]*\slang="([^"]+)"/.exec(html)?.[1] ?? '';
}

/** A letter of each script that a page in the language has. English names occur in every language. */
const letters: Readonly<Record<string, readonly string[]>> = { en: ['a'], ar: ['a', 'ب'] };

/**
 * The font files that a page can load, as they are written in its stylesheets. A browser takes each
 * letter from the first family of the theme that has it, for body text and for headings. All weights of
 * that family count, although it loads only those on the page, so this is the most it can be.
 */
export function fontFiles(css: string, language: string): string[] {
  const known = letters[language];
  if (known === undefined) {
    throw new Error(
      `No letter of the language "${language}" is known, so this gate needs an update`,
    );
  }
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, face = '']) => ({
    family: familyName(/font-family:([^;]+)/.exec(face)?.[1] ?? ''),
    file: /url\(["']?([^"')]+)/.exec(face)?.[1] ?? '',
    has: (letter: string) => hasCharacter(face, letter.codePointAt(0) ?? 0),
  }));
  const files = [...css.matchAll(/--font-family-(?:body|heading):([^;}]+)/g)].flatMap(
    ([, stack = '']) =>
      known.flatMap((letter) => {
        const usable = faces.filter((face) => face.has(letter));
        const first = stack
          .split(',')
          .map(familyName)
          .find((name) => usable.some(({ family }) => family === name));
        return usable.filter(({ family }) => family === first).map(({ file }) => file);
      }),
  );
  return [...new Set(files)];
}

const familyName = (name: string) => name.trim().replace(/^["']|["']$/g, '');

/** Whether the `unicode-range` of a face has the character. A face without one has every character. */
function hasCharacter(face: string, code: number): boolean {
  const ranges = /unicode-range:([^;]+)/.exec(face)?.[1];
  return (
    ranges === undefined ||
    ranges.split(',').some((range) => {
      const [first = '', last = first] = range.trim().replace(/^U\+/i, '').split('-');
      // `U+6??` is short for `U+600-6FF`.
      const start = Number.parseInt(first.replaceAll('?', '0'), 16);
      const end = Number.parseInt(last.replaceAll('?', 'F'), 16);
      return start <= code && code <= end;
    })
  );
}

/**
 * The pages of the build with their routes, from `server/app-paths-manifest.json` (which has every page
 * and route handler) and `app-path-routes-manifest.json` (which has their routes, without the groups).
 */
export function pageEntries(
  paths: unknown,
  routes: unknown,
): { readonly entry: string; readonly route: string }[] {
  const pages = Object.keys(record(paths, 'app-paths-manifest.json')).filter((entry) =>
    entry.endsWith('/page'),
  );
  if (pages.length === 0) {
    throw new Error('app-paths-manifest.json lists no pages, so this gate needs an update');
  }
  const routeOf = record(routes, 'app-path-routes-manifest.json');
  return pages.map((entry) => {
    const route = routeOf[entry];
    if (typeof route !== 'string') {
      throw new Error(`app-path-routes-manifest.json has no route for ${entry}`);
    }
    return { entry, route };
  });
}

/**
 * The files that a page loads: the scripts that Next.js itself needs, and the scripts and stylesheets
 * of the page, of its layouts and of their `not-found`, `error` and `loading` files.
 */
export function manifestAssets(
  buildManifest: unknown,
  clientReferences: unknown,
): { js: string[]; css: string[] } {
  const main = record(buildManifest, 'build-manifest.json').rootMainFiles;
  const [references] = Object.values(record(clientReferences, 'the client references'));
  const { entryJSFiles, entryCSSFiles } = record(references, 'the client references');
  const scripts = Object.values(record(entryJSFiles, 'entryJSFiles')).flat();
  const stylesheets = Object.values(record(entryCSSFiles, 'entryCSSFiles'))
    .flat()
    .map((file) => record(file, 'entryCSSFiles').path);
  return {
    js: fileNames(Array.isArray(main) ? [...main, ...scripts] : [main]),
    css: fileNames(stylesheets),
  };
}

function record(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${name} has another shape than expected, so this gate needs an update`);
  }
  return { ...value };
}

function fileNames(files: readonly unknown[]): string[] {
  return [
    ...new Set(
      files.map((file) => {
        if (typeof file !== 'string') {
          throw new Error(
            'A manifest lists something that is no file, so this gate needs an update',
          );
        }
        return file;
      }),
    ),
  ];
}

export function budgetProblems(
  routes: readonly string[],
  measurements: readonly Measurement[],
  budgets: Readonly<Record<string, Budget>>,
): string[] {
  return [
    ...[...new Set(routes)].flatMap((route) => {
      const budget = budgets[route];
      return budget === undefined
        ? [`${route}: has no budget in tooling/check-budgets.ts`]
        : routeProblems(
            route,
            budget,
            measurements.filter((measurement) => measurement.route === route),
          );
    }),
    ...Object.keys(budgets)
      .filter((route) => !routes.includes(route))
      .map((route) => `${route}: has a budget, but the build has no page for it`),
  ];
}

function routeProblems(
  route: string,
  budget: Budget,
  measurements: readonly Measurement[],
): string[] {
  const from = (source: Measurement['source']) =>
    measurements.filter((measurement) => measurement.source === source);
  const pages = from('html');
  const shells = from('error shell');
  if (budget === 'error shell') {
    if (route !== '/_global-error') {
      return [`${route}: only /_global-error may be marked as an error shell`];
    }
    return pages.length === 0 && shells.length > 0
      ? []
      : [`${route}: is no longer only an error shell, so it needs a budget`];
  }
  if ('from' in budget) {
    return pages.length > 0
      ? [`${route}: now has HTML, so its budget must not be "from: 'manifests'"`]
      : overBudget(budget, from('manifests'), route);
  }
  return [
    ...shells.map(
      ({ name }) => `${name}: is an error shell, so its size says nothing about ${route}`,
    ),
    ...('byLanguage' in budget
      ? overLanguageBudgets(budget.byLanguage, pages, route)
      : overBudget(budget, pages, route)),
  ];
}

function overLanguageBudgets(
  budgets: Readonly<Record<string, PageWeight>>,
  pages: readonly Measurement[],
  route: string,
): string[] {
  return [
    ...pages
      .filter(({ language = '' }) => !Object.hasOwn(budgets, language))
      .map(({ name, language }) => `${name}: has no budget for the language "${language}"`),
    ...Object.entries(budgets).flatMap(([language, budget]) =>
      overBudget(
        budget,
        pages.filter((page) => page.language === language),
        `${route} in "${language}"`,
      ),
    ),
  ];
}

function overBudget(
  budget: Weight & Partial<PageWeight>,
  measurements: readonly Measurement[],
  route: string,
): string[] {
  const kilobytes = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`;
  if (measurements.length === 0) {
    return [`${route}: nothing was measured; a route without HTML needs "from: 'manifests'"`];
  }
  return measurements.flatMap(({ name, weight }) =>
    (['js', 'css', 'font'] as const).flatMap((kind) => {
      const { [kind]: size = 0 } = weight;
      const { [kind]: limit } = budget;
      if (limit === undefined) {
        return [];
      }
      if (size === 0 && limit > 0) {
        return [`${name}: no ${kind} found, so this gate needs an update`];
      }
      return size > limit
        ? [`${name}: ${kilobytes(size)} ${kind}, budget ${kilobytes(limit)}`]
        : [];
    }),
  );
}
