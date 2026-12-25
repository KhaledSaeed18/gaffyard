export const cents = (price: { amount: number }) => price.amount / 100; // expect: no-money-arithmetic
export const day = (date: Date) => date.toLocaleDateString('en'); // expect: no-locale-formatting
export const number = new Intl.NumberFormat('en'); // expect: noRestrictedGlobals
