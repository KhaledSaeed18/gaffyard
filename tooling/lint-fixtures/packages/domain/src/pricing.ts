import type { Money } from '@gaffyard/contracts/money';

export const rate = (price: Money, days: number) => price.amount * days; // expect: no-money-arithmetic
export const label = (price: Money) => price.amount.toLocaleString('en'); // expect: no-locale-formatting
export const load = () => globalThis.fetch('/rates'); // expect: no-global-fetch
export const cast = (value: unknown) => value as Money; // expect: noUnsafeTypeAssertion
