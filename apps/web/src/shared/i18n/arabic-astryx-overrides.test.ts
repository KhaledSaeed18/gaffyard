import arabic from '@astryxdesign/core/locales/ar-SA.generated.js';
import english from '@astryxdesign/core/locales/en.json' with { type: 'json' };
import { expect, it } from 'vitest';
import { arabicAstryxOverrides } from './arabic-astryx-overrides';

it('has every message that the Arabic catalogue of Astryx lacks, and no other', () => {
  const missing = Object.keys(english).filter((key) => !Object.hasOwn(arabic, key));
  expect(Object.keys(arabicAstryxOverrides).toSorted()).toEqual(missing.toSorted());
});

it.each(Object.entries(arabicAstryxOverrides))(
  '%s has the arguments of the English one',
  (key, text) => {
    // The name and the format. The braces after a plural category hold a text, not an argument.
    const argumentsOf = (message: string) =>
      message.match(/(?<!\b(?:zero|one|two|few|many|other) )\{\w+(?:, \w+)?/g) ?? [];
    const messages: Readonly<Record<string, { readonly defaultMessage: string }>> = english;
    expect(argumentsOf(text)).toEqual(argumentsOf(messages[key]?.defaultMessage ?? ''));
  },
);
