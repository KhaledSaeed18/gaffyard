// The cycle is reported once, on type-cycle-a.ts.
import type { A } from './type-cycle-a';

export type B = { readonly a?: A };
