import { InternationalizationProvider, useTranslator } from '@astryxdesign/core/i18n';
import type { Locale } from '@gaffyard/contracts/locale';
import { renderToStaticMarkup } from 'react-dom/server';
import { locales } from '@/shared/i18n/locales';
import { choicesOf } from './choices-of';

type Values = Readonly<Record<string, string | number>>;

/**
 * - `invalid`: Astryx throws where the message is used, or shows a brace.
 * - `language`: no text, or Latin letters.
 * - `choices`: another plural or select, or not exactly the forms that Arabic has.
 * - `arguments`: a value is missing, or is there more or less often.
 * - `numbers`: a number has another format, or is missing.
 */
export type TranslationProblem = 'invalid' | 'language' | 'choices' | 'arguments' | 'numbers';

/** The plural forms that a translation needs. A test compares them with the ones of `Intl`. */
export const arabicForms = {
  cardinal: ['zero', 'one', 'two', 'few', 'many', 'other'],
  ordinal: ['other'],
} as const;

/** One count for each plural form of Arabic, and one more with the marks for thousands and decimals. */
const counts = [0, 1, 2, 3, 11, 100, 1234.5];
/** Arabic can say these with the form alone, such as `يومين` for two days. */
const countsInWords = new Set(['0', '1', '2']);
/** The start of every text that stands for an argument. The name of a form of a select has none. */
const mark = 'ضظ';
/** Names of keys, which stay as they are on the keyboard. */
const latinNames = /\b(?:Enter|Escape)\b/g;

interface ReaderProps {
  readonly cases: readonly Values[];
  readonly onTexts: (texts: string[]) => void;
}

function Reader({ cases, onTexts }: ReaderProps) {
  const translate = useTranslator();
  onTexts(cases.map((values) => translate('message', values)));
  return null;
}

/** The message for each set of values, from the formatter that shows it: Astryx's, not next-intl's. */
function format(locale: Locale, text: string, cases: readonly Values[]): string[] {
  let results: string[] = [];
  renderToStaticMarkup(
    <InternationalizationProvider
      locale={locales[locale].format}
      messages={{ [locale]: { message: text } }}
    >
      <Reader
        cases={cases}
        onTexts={(texts) => {
          results = texts;
        }}
      />
    </InternationalizationProvider>,
  );
  return results;
}

/** Every combination of the forms of the plurals and selects, with a value of its own for each other argument. */
function casesOf(arabic: string, english: string): Values[] {
  const both = `${english} ${arabic}`;
  const choices = choicesOf(both);
  const names = new Set([...both.matchAll(/\{\s*(\w+)/g)].flatMap(([, name]) => name ?? []));
  return [...names].reduce<Values[]>(
    (cases, name, index) => {
      const own = choices.filter(({ argument }) => argument === name);
      const isNumber = new RegExp(`\\{\\s*${name}\\s*,\\s*number`).test(english);
      let samples: (string | number)[] = [
        isNumber ? 4321.5 + 1000 * index : `${mark}${'ا'.repeat(index)}ظض`,
      ];
      if (own.some(({ type }) => type !== 'select')) {
        samples = counts;
      } else if (own.length > 0) {
        samples = own.flatMap(({ forms }) => forms);
      }
      return cases.flatMap((values) => samples.map((sample) => ({ ...values, [name]: sample })));
    },
    [{}],
  );
}

function shapesOf(text: string, formsOf: (choice: ReturnType<typeof choicesOf>[number]) => string) {
  const shapes = choicesOf(text).map(
    (choice) => `${choice.argument} ${choice.type} ${formsOf(choice)}`,
  );
  return [...new Set(shapes)].toSorted().join();
}

function haveSameChoices(arabic: string, english: string): boolean {
  const named = (forms: readonly string[]) => forms.toSorted().join(' ');
  const expected = shapesOf(english, ({ type, forms }) =>
    named(type === 'select' ? forms : arabicForms[type]),
  );
  // A form for one number, such as `=1`, can be there on top of the others.
  const actual = shapesOf(arabic, ({ type, forms }) =>
    named(type === 'select' ? forms : forms.filter((form) => !form.startsWith('='))),
  );
  return actual === expected;
}

/** How often each text is in the message. */
function argumentsIn(text: string, values: Values): string {
  return Object.values(values)
    .map((value) =>
      typeof value === 'string' && value.startsWith(mark) ? text.split(value).length - 1 : '',
    )
    .join();
}

function numbersIn(text: string): string {
  const numbers = text.replace(/\p{Bidi_Control}/gu, '').match(/\d+(?:[.,]\d+)*%?/g) ?? [];
  return numbers
    .filter((number) => !countsInWords.has(number))
    .toSorted()
    .join(' ');
}

/** What is wrong with the Arabic translation of a message of Astryx. */
export function translationProblems(arabic: string, english: string): TranslationProblem[] {
  const cases = casesOf(arabic, english);
  const expected = format('en', english, cases);
  let actual: string[];
  try {
    actual = format('ar', arabic, cases);
  } catch {
    return ['invalid'];
  }
  const problems = new Set<TranslationProblem>();
  if (!haveSameChoices(arabic, english)) {
    problems.add('choices');
  }
  for (const [index, values] of cases.entries()) {
    const text = actual[index] ?? '';
    const original = expected[index] ?? '';
    if (/[{}]/.test(text)) {
      problems.add('invalid');
    }
    if (text.trim() === '' || /\p{Script=Latin}/u.test(text.replace(latinNames, ''))) {
      problems.add('language');
    }
    if (argumentsIn(text, values) !== argumentsIn(original, values)) {
      problems.add('arguments');
    }
    if (numbersIn(text) !== numbersIn(original)) {
      problems.add('numbers');
    }
  }
  return [...problems].toSorted();
}
