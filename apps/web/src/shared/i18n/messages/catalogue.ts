import type { en } from './en';

type SameKeys<Messages> = {
  readonly [Key in keyof Messages]: Messages[Key] extends string ? string : SameKeys<Messages[Key]>;
};

/** What every catalogue has to be: a message for each key of the English one, and for no other. */
export type Catalogue = SameKeys<typeof en>;
