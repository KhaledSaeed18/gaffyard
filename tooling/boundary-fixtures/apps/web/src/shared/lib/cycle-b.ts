// The cycle is reported once, on cycle-a.ts.
import { a } from './cycle-a';

export const b = () => a;
