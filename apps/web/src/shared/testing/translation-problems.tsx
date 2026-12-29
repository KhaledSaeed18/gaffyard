import { InternationalizationProvider, useTranslator } from '@astryxdesign/core/i18n';
import type { Locale } from '@gaffyard/contracts/locale';
import { renderToStaticMarkup } from 'react-dom/server';
import { locales } from '@/shared/i18n/locales';
import { choicesOf } from './choices-of';

type Values = Readonly<Record<string, string | number>>;

/**
 * - `invalid`: Astryx throws where the message is used, or shows a brace.
 * - `language`: no text, an empty form, or a letter that is not Arabic.
 * - `choices`: another plural or select, another offset, or not exactly the forms that Arabic has.
 * - `arguments`: a value is missing, or is there more or less often.
 * - `numbers`: a number has another format, is missing, or is typed into the text.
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
/** A letter of a script that Arabic is not written in. */
const foreignLetter = /[^\P{L}\p{Script_Extensions=Arabic}]/u;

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
    (choice) => `${choice.argument} ${choice.type} ${choice.offset} ${formsOf(choice)}`,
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

/** The items of a list without those of another one, each taken away once. */
function without(items: readonly string[], others: readonly string[]): string[] {
  const rest = [...items];
  for (const other of others) {
    const index = rest.indexOf(other);
    if (index !== -1) {
      rest.splice(index, 1);
    }
  }
  return rest;
}

/** Numbers in the digits of any script. The formats of both locales write Latin ones (DEC-40). */
function numbersIn(text: string): string[] {
  return text.replace(/\p{Bidi_Control}/gu, '').match(/\p{Nd}+(?:[.,]\p{Nd}+)*%?/gu) ?? [];
}

/** None that the English text does not have, and none missing but a count that Arabic says in words. */
function haveSameNumbers(arabic: string, english: string): boolean {
  const [actual, expected] = [numbersIn(arabic), numbersIn(english)];
  return (
    without(actual, expected).length === 0 &&
    without(expected, actual).every((number) => countsInWords.has(number))
  );
}

/** The names of the forms without a text, such as `other` in `{side, select, old {Old } other {}}`. */
function emptyFormsIn(text: string): string[] {
  return [...text.matchAll(/([^\s{}]+)\s*\{\s*\}/g)].flatMap(([, name]) => name ?? []);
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
  if (without(emptyFormsIn(arabic), emptyFormsIn(english)).length > 0) {
    problems.add('language');
  }
  for (const [index, values] of cases.entries()) {
    const text = actual[index] ?? '';
    const original = expected[index] ?? '';
    if (/[{}]/.test(text)) {
      problems.add('invalid');
    }
    const isEmpty = text.replace(/\p{Cf}/gu, '').trim() === '';
    if (isEmpty || foreignLetter.test(text.replace(latinNames, ''))) {
      problems.add('language');
    }
    if (argumentsIn(text, values) !== argumentsIn(original, values)) {
      problems.add('arguments');
    }
    if (!haveSameNumbers(text, original)) {
      problems.add('numbers');
    }
  }
  return [...problems].toSorted();
}
