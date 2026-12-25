import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { expectAccessible } from '../test/expect-accessible';
import { Money, type MoneyProps } from './Money';

function renderMoney(props: MoneyProps) {
  return render(
    <Theme theme={neutralTheme}>
      <Money {...props} />
    </Theme>,
  );
}

/** Text without the direction marks and no-break spaces that Intl adds. */
function plainText(element: Element): string {
  return (element.textContent ?? '').replace(/[\u061c\u200e\u200f]/g, '').replace(/\s/g, ' ');
}

/** The characters of an element from left to right as they are painted, whatever their order in the text. */
function paintedText(element: Element): string {
  const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode();
  if (!text) {
    return '';
  }
  const characters = [...(text.textContent ?? '')].map((character, index) => {
    const range = document.createRange();
    range.setStart(text, index);
    range.setEnd(text, index + 1);
    return { character, box: range.getBoundingClientRect() };
  });
  return characters
    .filter(({ box }) => box.width > 0)
    .toSorted((a, b) => a.box.left - b.box.left)
    .map(({ character }) => character)
    .join('')
    .replace(/\s/g, ' ');
}

describe('Money', () => {
  it.each<[string, MoneyProps['value'], string]>([
    ['en-US', { amount: 123_456, currency: 'USD' }, '$1,234.56'],
    ['en-US', { amount: -5, currency: 'USD' }, '-$0.05'],
    ['en-US', { amount: 1_200, currency: 'JPY' }, '¥1,200'],
    ['en-US', { amount: 12_345, currency: 'KWD' }, 'KWD 12.345'],
    // Two decimals by ISO 4217, although Intl shows none by default.
    ['en-US', { amount: 150_050, currency: 'HUF' }, 'HUF 1,500.50'],
    ['en-US', { amount: 999_999_999_999_999, currency: 'USD' }, '$9,999,999,999,999.99'],
    ['ar', { amount: 123_456, currency: 'EGP' }, '1,234.56 ج.م.'],
    ['ar-EG', { amount: 123_456, currency: 'EGP' }, '١٬٢٣٤٫٥٦ ج.م.'],
  ])('formats for %s: %j', async (locale, value, expected) => {
    const screen = await renderMoney({ locale, value });
    expect(plainText(screen.container)).toBe(expected);
  });

  // Arabic words are painted from right to left, so their letters read backwards here.
  it.each<[string, MoneyProps['value'], string]>([
    ['en', { amount: -48_500, currency: 'USD' }, '-$485.00'],
    ['en', { amount: -12_345, currency: 'KWD' }, '-KWD 12.345'],
    ['en', { amount: 1_200, currency: 'JPY' }, '¥1,200'],
    ['ar', { amount: 48_500, currency: 'USD' }, 'US$ 485.00'],
    ['ar', { amount: 0, currency: 'USD' }, 'US$ 0.00'],
    ['ar', { amount: -48_500, currency: 'USD' }, 'US$ -485.00'],
    ['ar-EG', { amount: 48_500, currency: 'CAD' }, 'CA$ ٤٨٥٫٠٠'],
    ['ar', { amount: 48_500, currency: 'AED' }, '.إ.د 485.00'],
    ['ar', { amount: -48_500, currency: 'AED' }, '.إ.د -485.00'],
    ['ar', { amount: 1_200, currency: 'JPY' }, 'JP¥ 1,200'],
    ['ar', { amount: 48_500, currency: 'GBP' }, 'UK£ 485.00'],
    // With Arabic digits the locale puts the minus sign first in reading order, on the right.
    ['ar-EG', { amount: -48_500, currency: 'USD' }, 'US$ ٤٨٥٫٠٠-'],
    ['he', { amount: -48_500, currency: 'USD' }, '$ -485.00'],
    ['fr', { amount: -48_500, currency: 'USD' }, '-485,00 $US'],
  ])('paints %s %j in the same order in both directions', async (locale, value, expected) => {
    const screen = await renderMoney({ locale, value });
    for (const direction of ['ltr', 'rtl'] as const) {
      screen.container.dir = direction;
      expect(paintedText(screen.container), direction).toBe(expected);
    }
  });

  it('applies its own StyleX style', async () => {
    const screen = await renderMoney({
      locale: 'en-US',
      value: { amount: 100, currency: 'USD' },
    });
    const style = getComputedStyle(screen.getByText('$1.00').element());
    expect(style.unicodeBidi).toBe('plaintext');
    expect(style.whiteSpace).toBe('nowrap');
    expect(style.fontVariantNumeric).toBe('tabular-nums');
  });

  it('has no accessibility violations', async () => {
    const screen = await renderMoney({
      locale: 'ar',
      value: { amount: 100, currency: 'EGP' },
    });
    await expectAccessible(screen.container);
  });
});
