import { z } from 'zod'; // expect: useImportType

export type Input = z.ZodType;

export enum Status { // expect: noEnum
  Open = 0,
}

type State = 'draft' | 'confirmed' | 'returned';

export function label(state: State): string {
  // expect-next: useExhaustiveSwitchCases
  switch (state) {
    case 'draft':
      return 'Draft';
    default:
      return 'Other';
  }
}

export function casts(value: unknown, list: readonly string[]) {
  return [
    value as string, // expect: noUnsafeTypeAssertion
    <string>value, // expect: noUnsafeTypeAssertion
    list[0]!, // expect: noNonNullAssertion
    ['a'] as const,
  ];
}

export const cents = (price: { amount: number }) => price.amount / 100; // expect: no-money-arithmetic
export const day = (date: Date) => date.toLocaleDateString('en'); // expect: no-locale-formatting

export function loose(value: any) { // expect: noExplicitAny
  return value;
}

// expect-next: noTsIgnore
// @ts-ignore: it has a reason, and is still not allowed
export const wrong: string = 1;
