import { expect, it } from 'vitest';
import { type TranslationProblem, translationProblems } from './translation-problems';

const summary = {
  english:
    '{name}: {points, number} {points, plural, one {point} other {points}}, from {min} at {minPlace}, {missing, number} missing',
  arabic:
    '{name}: {points, number} {points, plural, zero {نقاط} one {نقطة} two {نقطتان} few {نقاط} many {نقطةً} other {نقطة}}، من {min} عند {minPlace}، المفقود: {missing, number}',
};
const title = { english: 'Bottom axis: {title}', arabic: 'المحور السفلي: {title}' };
const heatmap = {
  english: 'Heatmap {position, number}',
  arabic: 'خريطة حرارية {position, number}',
};
const keys = {
  english: 'Press Space or Enter. Press Escape when you are done.',
  arabic: 'اضغط على مفتاح المسافة أو Enter. اضغط على Escape عند الانتهاء.',
};

const characters =
  '{chars, plural, zero {لا أحرف} one {حرف واحد} two {حرفان} few {{chars} أحرف} many {{chars} حرفًا} other {{chars} حرف}}';
const nested = {
  english:
    '{lines, plural, =1 {{chars, plural, other {{chars} chars}}} other {{lines} lines in {file}, {chars, plural, other {{chars} chars}}}}',
  arabic: `{lines, plural, =1 {${characters}} zero {لا أسطر في {file}، ${characters}} one {${characters}} two {سطران في {file}، ${characters}} few {{lines} أسطر في {file}، ${characters}} many {{lines} سطرًا في {file}، ${characters}} other {{lines} سطر في {file}، ${characters}}}`,
};
const boundary = {
  english: '{item} moved{place, select, first { to the start} other {}}.',
  arabic: 'نُقل {item}{place, select, first { إلى البداية} other {}}.',
};

it.each([
  ['a plural and numbers', summary],
  ['an argument', title],
  ['a number', heatmap],
  ['names of keys', keys],
  ['arguments in the forms of a plural, and a plural in another', nested],
  [
    'a select',
    {
      english: '{place, select, first {{item} is first} other {{item} was moved}}',
      arabic: '{place, select, first {{item} في البداية} other {نُقل {item}}}',
    },
  ],
  ['an empty form that the English one has too', boundary],
])('finds nothing in a correct translation with %s', (_, { arabic, english }) => {
  expect(translationProblems(arabic, english)).toEqual([]);
});

it.each<[string, TranslationProblem, typeof summary, string | RegExp, string]>([
  ['a form of a plural misspelt', 'choices', summary, 'few {', 'fwe {'],
  ['no form `other`', 'invalid', summary, ' other {نقطة}', ''],
  ['no forms `few` and `many`', 'choices', summary, ' few {نقاط} many {نقطةً}', ''],
  ['a form given twice', 'invalid', summary, 'two {نقطتان}', 'two {نقطتان} two {نقطتان}'],
  ['no plural', 'choices', summary, /\{points, plural.*?\}\}/, 'نقطة'],
  ['a plural of another argument', 'choices', summary, '{points, plural', '{missing, plural'],
  ['ordinal in place of cardinal', 'choices', summary, 'plural', 'selectordinal'],
  ['a plural with an offset', 'choices', summary, 'plural, ', 'plural, offset:1 '],
  ['a brace too many in a plural', 'invalid', summary, 'one {نقطة}', 'one {نقطة}}'],
  ['no brace at the end of a form', 'invalid', summary, 'one {نقطة}', 'one {نقطة'],
  ['no brace at the end of an argument', 'invalid', title, '{title}', '{title'],
  ['a brace too many after an argument', 'invalid', title, '{title}', '{title}}'],
  ['the English text', 'language', summary, summary.arabic, summary.english],
  ['the English text without a plural', 'language', title, title.arabic, title.english],
  ['one form in English', 'language', summary, 'many {نقطةً}', 'many {points}'],
  ['a form with only the name of an argument', 'language', summary, 'few {نقاط}', 'few {name}'],
  ['no text', 'language', keys, keys.arabic, ' '],
  ['only a mark for the direction', 'language', keys, keys.arabic, '\u200F'],
  ['an empty form', 'language', summary, 'few {نقاط}', 'few {}'],
  ['another empty form', 'language', boundary, 'first { إلى البداية}', 'first {}'],
  ['a word in Cyrillic', 'language', title, 'المحور', 'Ось'],
  ['a form with only an argument', 'arguments', summary, 'few {نقاط}', 'few {{name}}'],
  ['an argument misspelt', 'arguments', title, '{title}', '{titel}'],
  ['no argument', 'arguments', summary, ' عند {minPlace}', ''],
  ['one argument twice, another missing', 'arguments', summary, '{minPlace}', '{min}'],
  [
    'one argument more, after the word `other`',
    'arguments',
    title,
    '{title}',
    '{title} other {name}',
  ],
  ['a percent sign', 'numbers', heatmap, 'number}', 'number, percent}'],
  ['a number without its format', 'numbers', summary, '{missing, number}', '{missing}'],
  ['no number', 'numbers', summary, '{points, number} ', ''],
  ['no argument in a form of a plural in another', 'numbers', nested, '{chars} أحرف', 'أحرف'],
  ['a number typed into the text', 'numbers', title, '{title}', '{title} 2'],
  ['a number typed in Arabic digits', 'numbers', title, '{title}', '{title} ٢'],
])('finds %s: %s', (_, problem, { arabic, english }, from, to) => {
  const broken = arabic.replace(from, to);
  expect(broken).not.toBe(arabic);
  expect(translationProblems(broken, english)).toContain(problem);
});

it('finds another form of a select', () => {
  const english = '{side, select, old {Before} other {After}}';
  expect(translationProblems('{side, select, odl {قبل} other {بعد}}', english)).toEqual([
    'choices',
  ]);
});
