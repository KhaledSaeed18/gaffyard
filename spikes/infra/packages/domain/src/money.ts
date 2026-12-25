export interface MoneyValue {
  readonly amount: number;
  readonly currency: string;
}

export function addMoney(a: MoneyValue, b: MoneyValue): MoneyValue {
  if (a.currency !== b.currency) {
    throw new RangeError(`Currency mismatch: ${a.currency} and ${b.currency}`);
  }
  return { amount: a.amount + b.amount, currency: a.currency };
}

export function formatMoney(value: MoneyValue, locale: string): string {
  const format = new Intl.NumberFormat(locale, { style: 'currency', currency: value.currency });
  // The currency's minor-unit digits: two for USD, none for JPY, three for KWD.
  const digits =
    format.formatToParts(0).find((part) => part.type === 'fraction')?.value.length ?? 0;
  return format.format(value.amount / 10 ** digits);
}
