import { describe, expect, it } from 'vitest';
import { appLocale, isAppLocale, locales } from './locales';

describe('locales', () => {
  it('gives each locale a language and a direction', () => {
    expect(locales).toEqual({ en: { lang: 'en', dir: 'ltr' } });
  });

  it.each(['', 'fr', 'EN', 'en-US', 'toString', '__proto__'])('does not know %j', (value) => {
    expect(isAppLocale(value)).toBe(false);
  });

  it('falls back for a locale of the product that the app cannot show yet', () => {
    expect(appLocale('en')).toBe('en');
    expect(appLocale('ar')).toBe('en');
  });
});
