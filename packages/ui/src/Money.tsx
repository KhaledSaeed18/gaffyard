import { Text, type TextProps } from '@astryxdesign/core/Text';
import { minorUnitDigits } from '@gaffyard/contracts/currency';
import type { Money as MoneyValue } from '@gaffyard/contracts/money';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  // `plaintext` orders the amount by its own text. `isolate` would take the direction of the parent
  // and paint -$485.00 as $485.00- inside right-to-left text.
  amount: { unicodeBidi: 'plaintext', whiteSpace: 'nowrap' },
});

export interface MoneyProps {
  /** Amount in minor units with its ISO 4217 currency. */
  value: MoneyValue;
  /** BCP 47 locale the amount is formatted for. */
  locale: string;
  /** Semantic text type, as on Text. */
  type?: NonNullable<TextProps['type']>;
}

const leftToRightMark = '\u200e';
const rightToLeftMark = '\u200f';

/**
 * Adds the direction marks that `Intl` leaves out around the currency:
 * - after `US$`, `UK£` or `JP¥`, or right-to-left text paints the symbol before the letters;
 * - before the currency of a right-to-left amount, or the minus sign, which carries a left-to-right
 *   mark, pulls the currency to the other side of the digits than in a positive amount.
 */
function formatAmount(format: Intl.NumberFormat, majorUnits: number): string {
  const parts = format.formatToParts(majorUnits);
  const isRightToLeft = /^[\u061c\u200f]/.test(parts[0]?.value ?? '');
  return parts
    .map((part) => {
      if (part.type !== 'currency') {
        return part.value;
      }
      const currency = part.value.replace(/(?<=\p{Script=Latin})\P{L}$/u, `$&${leftToRightMark}`);
      return isRightToLeft ? rightToLeftMark + currency : currency;
    })
    .join('');
}

export function Money({ value, locale, type = 'body' }: MoneyProps) {
  const digits = minorUnitDigits(value.currency);
  const format = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: value.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  // Reading the decimal once, instead of calculating it, shows every amount of up to 15 digits exactly.
  const majorUnits = Number(`${value.amount}E-${digits}`);
  return (
    <Text type={type} hasTabularNumbers xstyle={styles.amount}>
      {formatAmount(format, majorUnits)}
    </Text>
  );
}
