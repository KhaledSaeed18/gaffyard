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

  it('applies its own StyleX style on top of the Astryx styles', async () => {
    const screen = await renderMoney({
      locale: 'en-US',
      value: { amount: 100, currency: 'USD' },
    });
    const style = getComputedStyle(screen.getByText('$1.00').element());
    expect(style.unicodeBidi).toBe('isolate');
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
