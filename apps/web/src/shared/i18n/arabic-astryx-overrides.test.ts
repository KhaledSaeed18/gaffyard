import arabic from '@astryxdesign/core/locales/ar-SA.generated.js';
import english from '@astryxdesign/core/locales/en.json' with { type: 'json' };
import { expect, it } from 'vitest';
import { arabicForms, translationProblems } from '@/shared/testing/translation-problems';
import { arabicAstryxOverrides } from './arabic-astryx-overrides';

it('has every message that the Arabic catalogue of Astryx lacks, and no other', () => {
  const missing = Object.keys(english).filter((key) => !Object.hasOwn(arabic, key));
  expect(Object.keys(arabicAstryxOverrides).toSorted()).toEqual(missing.toSorted());
});

it.each(Object.entries(arabicAstryxOverrides))('%s matches the English one', (key, text) => {
  const messages: Readonly<Record<string, { readonly defaultMessage: string }>> = english;
  expect(translationProblems(text, messages[key]?.defaultMessage ?? '')).toEqual([]);
});

it.each(['cardinal', 'ordinal'] as const)('is compared with every %s form of Arabic', (type) => {
  const { pluralCategories } = new Intl.PluralRules('ar', { type }).resolvedOptions();
  expect(arabicForms[type].toSorted()).toEqual(pluralCategories.toSorted());
});
