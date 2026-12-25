// expect: no-circular
import type { B } from './type-cycle-b';

export type A = { readonly b?: B };
