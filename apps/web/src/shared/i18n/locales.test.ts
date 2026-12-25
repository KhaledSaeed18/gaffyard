import { describe, expect, it } from 'vitest';
import { isLocale, locales } from './locales';

describe('locales', () => {
  it('gives each locale a name, a language, a direction and a format with pinned digits', () => {
    expect(locales).toEqual({
      en: { name: 'English', lang: 'en', dir: 'ltr', format: 'en-u-nu-latn' },
      ar: { name: 'العربية', lang: 'ar', dir: 'rtl', format: 'ar-u-nu-latn' },
    });
  });

  it.each(['', 'fr', 'EN', 'en-US', 'ar-SA', 'toString', '__proto__'])(
    'does not know %j',
    (value) => {
      expect(isLocale(value)).toBe(false);
    },
  );

  it.each(['en', 'ar'])('knows %j', (value) => {
    expect(isLocale(value)).toBe(true);
  });
});
