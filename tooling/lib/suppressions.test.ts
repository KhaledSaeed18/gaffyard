import { describe, expect, it } from 'vitest';
import { findSuppressions } from './suppressions.ts';

// Put together here, because the check reads this file too.
const biome = `biome-${'ignore'}`;
const typescript = (name: string) => `@ts-${name}`;

describe('findSuppressions', () => {
  it.each([
    ['a line comment', `// ${biome} lint/a: why`, 1],
    ['a block comment', `/* ${biome} lint/a: why */`, 1],
    ['a later line of a block comment', `const a = 1;\n/*\n${biome} lint/a: why\n*/`, 3],
    ['a JSX comment', `{/*\n  ${biome} lint/a: why */}`, 2],
    ['a whole file', `/**\n * ${biome}-all lint/a: why\n */`, 2],
    ['a range', `// ${biome}-start lint/a: why`, 1],
    ['a CSS comment', `a {}\n/* ${biome} lint/a: why */`, 2],
    ['an HTML comment', `<!-- ${biome} lint/a: why -->`, 1],
    ['a YAML comment', `# ${biome}`, 1],
    ['ignore', `// ${typescript('ignore')}: a long enough reason`, 1],
    ['ignore on a later line', `/*\n${typescript('ignore')} */`, 2],
    ['nocheck', `// ${typescript('nocheck')}`, 1],
    ['nocheck in a block comment', `/*\n ${typescript('nocheck')}\n*/`, 2],
    ['nocheck in capitals', `// ${typescript('nocheck').toUpperCase()}`, 1],
    ['expect-error without a reason', `// ${typescript('expect-error')}`, 1],
    ['expect-error with a short reason', `// ${typescript('expect-error')}: wrong`, 1],
    [
      'expect-error with code after the comment',
      `/* ${typescript('expect-error')} */ const value = 1;`,
      1,
    ],
    [
      'expect-error with code on the next line',
      `/*\n${typescript('expect-error')} */\nconst value: string = 1;`,
      2,
    ],
    ['a lib reference', `/// <${'reference'} lib="dom" />`, 1],
    ['a coverage exclusion', `/* v8 ${'ignore'} next */`, 1],
    ['a coverage exclusion over two lines', `/* istanbul\n${'ignore'} next */`, 1],
    ['a knip tag', `/** @${'public'} */`, 1],
  ])('finds %s', (_name, text, line) => {
    expect(findSuppressions(text)).toEqual([expect.stringMatching(`^${line}: `)]);
  });

  it.each([
    `// ${typescript('expect-error')}: the library's types miss this overload`,
    `/* ${typescript('expect-error')} the library's types miss this overload */`,
    '/// <reference types="node" />',
    '// The public API ignores this.',
  ])('accepts %j', (text) => {
    expect(findSuppressions(text)).toEqual([]);
  });

  it('finds each one', () => {
    expect(findSuppressions(`// ${biome}\n\n// ${biome}`)).toHaveLength(2);
  });
});
