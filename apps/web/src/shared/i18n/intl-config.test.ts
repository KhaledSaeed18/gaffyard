import type { Locale } from '@gaffyard/contracts/locale';
import { createFormatter, createTranslator, IntlErrorCode } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

// Next.js replaces this package in a build. On its own it only throws.
vi.mock('server-only', () => ({}));
const { intlConfig } = await import('./intl-config');

const formatter = (locale: Locale, timeZone = 'Asia/Dubai') =>
  createFormatter(intlConfig(locale, timeZone));
/** Late in the evening in UTC: another day in the Gulf than in the US. */
const instant = new Date('2027-01-03T21:30:00Z');

describe('the formatters', () => {
  it.each([
    ['en', 'Asia/Dubai', 'January 4, 2027'],
    ['en', 'America/Los_Angeles', 'January 3, 2027'],
    ['ar', 'Asia/Dubai', '4 يناير 2027'],
    ['ar', 'America/Los_Angeles', '3 يناير 2027'],
  ] as const)('show a date in %s in the time zone %s as %s', (locale, timeZone, text) => {
    expect(formatter(locale, timeZone).dateTime(instant, 'long')).toBe(text);
  });

  it.each([
    ['en', '1,234,567.89'],
    ['ar', '1,234,567.89'],
  ] as const)('show a number in %s as %s', (locale, text) => {
    expect(formatter(locale).number(1_234_567.89)).toBe(text);
  });

  /*
   * Today `ar` has these digits anyway. This is about the day when the data of a server or a browser
   * has others, so it looks at what is asked for and not at the result.
   */
  it.each(['en', 'ar'] as const)(
    'ask for the digits in %s and do not leave them to Intl',
    (locale) => {
      const { locale: tag } = intlConfig(locale, 'Asia/Dubai');
      expect(new Intl.Locale(tag).numberingSystem).toBe('latn');
      expect(new Intl.NumberFormat(tag).resolvedOptions().locale).toBe(tag);
      expect(new Intl.DateTimeFormat(tag).resolvedOptions().locale).toBe(tag);
    },
  );
});

it('fails for a message that cannot be formatted, instead of showing its key', () => {
  const t = createTranslator({
    ...intlConfig('en', 'Asia/Dubai'),
    messages: { day: '{date, date}' },
  });
  expect(() => t('day', { date: new Date(Number.NaN) })).toThrow(IntlErrorCode.FORMATTING_ERROR);
});
