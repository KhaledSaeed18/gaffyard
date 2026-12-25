import { describe, expect, it } from 'vitest';
import { budgetProblems, firstLoadAssets } from './budgets.ts';

describe('firstLoadAssets', () => {
  it('finds scripts and stylesheets once each, and nothing else', () => {
    const html = `<html><head>
      <link rel="stylesheet" href="/_next/a.css" data-precedence="next"/>
      <link rel="stylesheet" href="/api/theme/b.css"/>
      <link rel="icon" href="/favicon.ico"/>
      <link rel="preload" as="script" fetchPriority="low" href="/_next/a.js"/>
      <link rel="modulepreload" href="/_next/m.js"/>
      <link rel="preload" as="font" href="/_next/a.woff2"/>
      <script src="/_next/a.js" async=""></script>
      <script src="/_next/b.js" async=""></script>
      <script src="/_next/old.js" noModule=""></script>
      <script>self.x = 1</script></head></html>`;
    expect(firstLoadAssets(html)).toEqual({
      js: ['/_next/a.js', '/_next/m.js', '/_next/b.js'],
      css: ['/_next/a.css', '/api/theme/b.css'],
    });
  });
});

describe('budgetProblems', () => {
  const page = (weight: { js: number; css: number }, html = '<html lang="en">') => [
    { route: '/[tenant]', name: '/a', html, weight },
  ];
  const budgets = { '/[tenant]': { js: 200, css: 100 } };
  const errorShell = '<html id="__next_error__">';

  it('accepts a page up to its budget', () => {
    expect(budgetProblems(page({ js: 200, css: 100 }), budgets)).toEqual([]);
  });

  it.each([
    ['JavaScript over the budget', page({ js: 201, css: 100 }), budgets, 'js, budget'],
    ['CSS over the budget', page({ js: 200, css: 101 }), budgets, 'css, budget'],
    ['a page without scripts', page({ js: 0, css: 100 }), budgets, 'no js found'],
    ['a page without stylesheets', page({ js: 200, css: 0 }), budgets, 'no css found'],
    ['a route without a budget', page({ js: 1, css: 1 }), {}, 'no budget'],
    ['a budget without a page', [], budgets, 'no page'],
    ['an error shell', page({ js: 1, css: 1 }, errorShell), budgets, 'is an error shell'],
    [
      'a page that is no longer an error shell',
      page({ js: 1, css: 1 }),
      { '/[tenant]': 'error shell' as const },
      'needs a budget',
    ],
  ])('rejects %s', (_name, pages, limits, message) => {
    expect(budgetProblems(pages, limits)).toEqual([expect.stringContaining(message)]);
  });

  it('expects no size of an error shell', () => {
    const pages = page({ js: 9_999, css: 0 }, errorShell);
    expect(budgetProblems(pages, { '/[tenant]': 'error shell' })).toEqual([]);
  });
});
