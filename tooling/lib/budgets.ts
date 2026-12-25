/** Bytes after gzip, for what the HTML of a page loads before anyone interacts with it (rule P2). */
export interface Weight {
  readonly js: number;
  readonly css: number;
}

export interface Page {
  /** The route of the page, such as `/[tenant]/[locale]`. */
  readonly route: string;
  /** Its path in the build output, such as `/northlight/en`. */
  readonly name: string;
  readonly html: string;
}

/** Next.js sends this instead of a page whose rendering ended with `notFound()` or an error. */
function isErrorShell(html: string): boolean {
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

export function budgetProblems(
  pages: readonly (Page & { readonly weight: Weight })[],
  budgets: Readonly<Record<string, Weight | 'error shell'>>,
): string[] {
  const kilobytes = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`;
  const problems = pages.flatMap(({ route, name, html, weight }) => {
    const budget = budgets[route];
    if (budget === undefined) {
      return [`${name}: the route ${route} has no budget`];
    }
    if (budget === 'error shell') {
      return isErrorShell(html) ? [] : [`${name}: ${route} now has HTML, so it needs a budget`];
    }
    if (isErrorShell(html)) {
      return [`${name}: is an error shell, so its size says nothing about ${route}`];
    }
    return (['js', 'css'] as const).flatMap((kind) => {
      if (weight[kind] === 0 && budget[kind] > 0) {
        return [`${name}: no ${kind} found, so this gate needs an update`];
      }
      return weight[kind] > budget[kind]
        ? [`${name}: ${kilobytes(weight[kind])} ${kind}, budget ${kilobytes(budget[kind])}`]
        : [];
    });
  });
  const seen = new Set(pages.map(({ route }) => route));
  return [
    ...problems,
    ...Object.keys(budgets)
      .filter((route) => !seen.has(route))
      .map((route) => `${route}: has a budget, but the build has no page for it`),
  ];
}
