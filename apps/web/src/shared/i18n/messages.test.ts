import type { Locale } from '@gaffyard/contracts/locale';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { intlConfig } from './intl-config';

const locales = ['en', 'ar'] as const satisfies readonly Locale[];
const config = (locale: Locale) => intlConfig(locale, 'Asia/Dubai');

/** The path and the text of every message in a catalogue. */
function messagesOf(value: object, path: readonly string[] = []): [string, string][] {
  return Object.entries(value)
    .flatMap(([key, child]) =>
      typeof child === 'string'
        ? [[[...path, key].join('.'), child] as const]
        : messagesOf(child, [...path, key]),
    )
    .map(([key, text]) => [key, text]);
}

const values = {
  tenant: 'Sahra',
  days: 3,
  start: new Date('2027-01-03T21:30:00Z'),
  rate: () => 'AED 485.00',
};
const otherValues = {
  tenant: 'Northlight',
  days: 14,
  start: new Date('2028-02-03T21:30:00Z'),
  rate: () => '$1.00',
};

/** The arguments that change the text of a message. Formatting it at all proves that it is valid ICU. */
function argumentsOf(locale: Locale, text: string): string[] {
  const format = (change: object) =>
    createTranslator({
      ...config(locale),
      messages: { message: text },
    }).markup('message', { ...values, ...change });
  const original = format({});
  return Object.entries(otherValues)
    .filter(([name, value]) => format({ [name]: value }) !== original)
    .map(([name]) => name);
}

describe('the catalogues', () => {
  const [english, arabic] = locales.map((locale) => new Map(messagesOf(config(locale).messages)));

  it('have the same messages', () => {
    expect([...(arabic?.keys() ?? [])].toSorted()).toEqual([...(english?.keys() ?? [])].toSorted());
  });

  it.each([...(english ?? [])])('%s has a text and the same arguments in both', (key, text) => {
    const translation = arabic?.get(key) ?? '';
    expect(text.trim()).not.toBe('');
    expect(translation.trim()).not.toBe('');
    expect(argumentsOf('ar', translation)).toEqual(argumentsOf('en', text));
  });

  it.each(locales)('have every plural form of the language: %s', (locale) => {
    const { pluralCategories } = new Intl.PluralRules(locale).resolvedOptions();
    const plurals = messagesOf(config(locale).messages).filter(([, text]) =>
      /,\s*(?:plural|selectordinal)\s*,/.test(text),
    );
    expect(plurals).not.toEqual([]);
    for (const [key, text] of plurals) {
      const forms = pluralCategories.filter((form) => new RegExp(`\\b${form}\\s*\\{`).test(text));
      expect(forms, key).toEqual(pluralCategories);
    }
  });
});

describe('plurals', () => {
  const rental = (locale: Locale, days: number) =>
    createTranslator({ ...config(locale), namespace: 'home' }).markup('exampleRental', {
      days,
      start: values.start,
      rate: values.rate,
    });

  it.each([
    [0, '0 يوم'],
    [1, 'يوم واحد'],
    [2, 'يومين'],
    [3, '3 أيام'],
    [10, '10 أيام'],
    [11, '11 يومًا'],
    [99, '99 يومًا'],
    [100, '100 يوم'],
    [103, '103 أيام'],
  ])('uses the Arabic form for %i', (days, text) => {
    expect(rental('ar', days)).toBe(
      `استئجار لمدة ${text} ابتداءً من 4 يناير 2027 يكلّف AED 485.00 عن كل يوم.`,
    );
  });

  it.each([
    [1, '1 day'],
    [2, '2 days'],
  ])('uses the English form for %i', (days, text) => {
    expect(rental('en', days)).toBe(
      `A rental of ${text} from January 4, 2027 costs AED 485.00 for each day.`,
    );
  });
});
