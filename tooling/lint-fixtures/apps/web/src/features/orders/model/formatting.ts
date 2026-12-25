import type { Money } from '@gaffyard/contracts/money';

export function formats(price: Money, date: Date, maybe?: Date) {
  return [
    new Intl.NumberFormat('en'), // expect: noRestrictedGlobals
    price.amount.toLocaleString('en'), // expect: no-locale-formatting
    date.toLocaleDateString(), // expect: no-locale-formatting
    date.toLocaleTimeString('en'), // expect: no-locale-formatting
    maybe?.toLocaleDateString(), // expect: no-locale-formatting
    maybe?.toLocaleTimeString?.('en'), // expect: no-locale-formatting
    date['toLocaleString']('en', { month: 'short' }), // expect: no-locale-formatting
    new globalThis.Intl.NumberFormat('en'), // expect: no-locale-formatting
    window.Intl.DateTimeFormat('en'), // expect: no-locale-formatting
    globalThis?.Intl?.ListFormat, // expect: no-locale-formatting
    self['Intl'].PluralRules, // expect: no-locale-formatting
  ];
}

export function arithmetic(price: Money, discount: Money, days: number) {
  let running = 0;
  running += price.amount; // expect: no-money-arithmetic
  return [
    running,
    price.amount * days, // expect: no-money-arithmetic
    price.amount / 100, // expect: no-money-arithmetic
    price.amount + discount.amount, // expect: no-money-arithmetic
    days - price.amount, // expect: no-money-arithmetic
    days * 2,
    price.amount > discount.amount,
  ];
}

export function globals() {
  const { Intl: formats } = globalThis; // expect: no-locale-formatting
  return formats;
}
