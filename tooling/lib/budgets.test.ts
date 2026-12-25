import { describe, expect, it } from 'vitest';
import {
  budgetProblems,
  firstLoadAssets,
  fontFiles,
  languageOf,
  manifestAssets,
  pageEntries,
} from './budgets.ts';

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

describe('languageOf', () => {
  it('reads the language of the page and not of a part of it', () => {
    expect(languageOf('<!DOCTYPE html><html dir="rtl" lang="ar"><bdi lang="en">')).toBe('ar');
    expect(languageOf('<html id="__next_error__"><bdi lang="en">')).toBe('');
  });
});

describe('fontFiles', () => {
  const face = (family: string, file: string, range: string) =>
    `@font-face{font-family:${family};src:url(${file})format("woff2");unicode-range:${range}}`;
  const faces = [
    face('Figtree', '/figtree-400', 'U+0-FF,U+131'),
    face('Figtree', '/figtree-700', 'U+0-FF,U+131'),
    face('Figtree', '/figtree-ext', 'U+100-2BA'),
    face('"Fustat"', '/fustat-arabic', 'U+6??, U+750-77F'),
    face('"Fustat"', '/fustat-latin', 'U+00??'),
    face('Outfit', '/outfit', 'U+0-FF'),
    '@font-face{font-family:Montserrat;src:url("/montserrat")}',
  ].join('');
  const theme = (body: string, heading: string) =>
    `${faces}:root{--font-family-body:${body}, Arial;--font-family-heading: ${heading}, serif}`;

  it('finds every weight of the fonts of the theme for the letters of the language', () => {
    const css = theme('Figtree', '"Figtree"');
    expect(fontFiles(css, 'en')).toEqual(['/figtree-400', '/figtree-700']);
    // No font of the theme has the letters, so it is one of the system.
    expect(fontFiles(css, 'ar')).toEqual(['/figtree-400', '/figtree-700']);
  });

  it('takes a letter from the first font that has it', () => {
    expect(fontFiles(theme('Figtree, Fustat', 'Montserrat'), 'ar')).toEqual([
      '/figtree-400',
      '/figtree-700',
      '/fustat-arabic',
      '/montserrat',
    ]);
  });

  it('rejects a language that it does not know', () => {
    expect(() => fontFiles(theme('Figtree', 'Figtree'), 'fr')).toThrow('needs an update');
  });
});

describe('pageEntries', () => {
  it('lists every page with its route, and no route handler', () => {
    const paths = { '/(shop)/[tenant]/page': 'a.js', '/api/x/route': 'b.js' };
    const routes = { '/(shop)/[tenant]/page': '/[tenant]', '/api/x/route': '/api/x' };
    expect(pageEntries(paths, routes)).toEqual([
      { entry: '/(shop)/[tenant]/page', route: '/[tenant]' },
    ]);
  });

  it.each([[[]], [{}], [{ pages: ['/a'] }], [null]])('rejects the manifest %j', (paths) => {
    expect(() => pageEntries(paths, {})).toThrow('needs an update');
  });
});

describe('manifestAssets', () => {
  const css = { path: 'a.css', inlined: false };
  const references = {
    page: {
      entryJSFiles: { layout: ['a.js'], page: ['a.js', 'b.js'] },
      entryCSSFiles: { layout: [css], page: [css] },
    },
  };

  it('finds the scripts and stylesheets of the page and of Next.js once each', () => {
    expect(manifestAssets({ rootMainFiles: ['main.js'] }, references)).toEqual({
      js: ['main.js', 'a.js', 'b.js'],
      css: ['a.css'],
    });
  });

  it.each([
    [{}, references],
    [{ rootMainFiles: ['main.js'] }, {}],
    [{ rootMainFiles: ['main.js'] }, { page: { entryJSFiles: {} } }],
    [{ rootMainFiles: ['main.js'] }, { page: { entryJSFiles: { a: [{}] }, entryCSSFiles: {} } }],
  ])('rejects the manifests %j and %j', (build, clientReferences) => {
    expect(() => manifestAssets(build, clientReferences)).toThrow('needs an update');
  });
});

describe('budgetProblems', () => {
  const route = '/[tenant]';
  const measured = (js: number, css: number, source: 'html' | 'error shell' | 'manifests') => [
    { route, name: '/a', source, language: 'en', weight: { js, css, font: 50 } },
  ];
  const budget = { js: 200, css: 100, font: 50 };
  const fromManifests = { js: 200, css: 100, from: 'manifests' as const };

  it.each([
    [measured(200, 100, 'html'), budget],
    [measured(200, 100, 'html'), { byLanguage: { en: budget } }],
    [measured(200, 100, 'manifests'), fromManifests],
    [[...measured(9, 0, 'error shell'), ...measured(200, 100, 'manifests')], fromManifests],
  ])('accepts %j for %j', (measurements, limit) => {
    expect(budgetProblems([route], measurements, { [route]: limit })).toEqual([]);
  });

  it.each([
    ['JavaScript over the budget', measured(201, 100, 'html'), budget, 'js, budget'],
    ['CSS over the budget', measured(200, 101, 'html'), budget, 'css, budget'],
    ['fonts over the budget', measured(1, 1, 'html'), { ...budget, font: 49 }, 'font, budget'],
    [
      'a page over the budget of its language',
      measured(1, 101, 'html'),
      { byLanguage: { en: budget } },
      'css, budget',
    ],
    ['a page without scripts', measured(0, 100, 'html'), budget, 'no js found'],
    ['a page without stylesheets', measured(200, 0, 'html'), budget, 'no css found'],
    ['too much in the manifests', measured(201, 1, 'manifests'), fromManifests, 'js, budget'],
    ['HTML where none was expected', measured(1, 1, 'html'), fromManifests, 'now has HTML'],
    [
      'a page rendered on request without the marker',
      measured(1, 1, 'manifests'),
      budget,
      'needs "from: \'manifests\'"',
    ],
    [
      'an error shell next to a page',
      [...measured(1, 1, 'html'), ...measured(1, 1, 'error shell')],
      budget,
      'is an error shell',
    ],
  ])('rejects %s', (_name, measurements, limit, message) => {
    expect(budgetProblems([route], measurements, { [route]: limit })).toEqual([
      expect.stringContaining(message),
    ]);
  });

  it('rejects a language without a budget and a budget without a page in the language', () => {
    const limit = { byLanguage: { ar: budget } };
    expect(budgetProblems([route], measured(1, 1, 'html'), { [route]: limit })).toEqual([
      expect.stringContaining('/a: has no budget for the language "en"'),
      expect.stringContaining('/[tenant] in "ar": nothing was measured'),
    ]);
  });

  describe('with the marker for an error shell', () => {
    const problems = (route: string, sources: readonly ('html' | 'error shell' | 'manifests')[]) =>
      budgetProblems(
        [route],
        sources.map((source) => ({ route, name: route, source, weight: { js: 999, css: 0 } })),
        { [route]: 'error shell' },
      );

    it('accepts the error page of Next.js, whatever its size', () => {
      expect(problems('/_global-error', ['error shell', 'manifests'])).toEqual([]);
    });

    it.each([[['html']], [['manifests']]] as const)('rejects it when it is %j', (sources) => {
      expect(problems('/_global-error', sources)).toEqual([expect.stringContaining('no longer')]);
    });

    it('rejects every other page, also one that ends in notFound()', () => {
      expect(problems('/[tenant]', ['error shell', 'manifests'])).toEqual([
        expect.stringContaining('only /_global-error'),
      ]);
    });
  });

  it('rejects a route without a budget and a budget without a route', () => {
    expect(budgetProblems(['/new'], [], { [route]: budget })).toEqual([
      expect.stringContaining('/new: has no budget'),
      expect.stringContaining('/[tenant]: has a budget, but the build has no page'),
    ]);
  });
});
