import { Text, type TextProps } from '@astryxdesign/core/Text';
import { formatMoney, type MoneyValue } from '@spike/domain/money';

export interface MoneyProps {
  /** Amount in minor units with its ISO 4217 currency. */
  value: MoneyValue;
  /** BCP 47 locale used to format the amount. */
  locale?: string;
  /** Text type of the amount. */
  type?: NonNullable<TextProps['type']>;
}

export function Money({ value, locale = 'en', type = 'body' }: MoneyProps) {
  return (
    <Text type={type} hasTabularNumbers>
      {formatMoney(value, locale)}
    </Text>
  );
}
