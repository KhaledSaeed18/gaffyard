import { Text, type TextProps } from '@astryxdesign/core/Text';
import { minorUnitDigits } from '@gaffyard/contracts/currency';
import type { Money as MoneyValue } from '@gaffyard/contracts/money';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  // Keeps the sign, digits and currency together, and in order inside text of the other direction.
  amount: { unicodeBidi: 'isolate', whiteSpace: 'nowrap' },
});

export interface MoneyProps {
  /** Amount in minor units with its ISO 4217 currency. */
  value: MoneyValue;
  /** BCP 47 locale the amount is formatted for. */
  locale: string;
  /** Semantic text type, as on Text. */
  type?: NonNullable<TextProps['type']>;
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
      {format.format(majorUnits)}
    </Text>
  );
}
