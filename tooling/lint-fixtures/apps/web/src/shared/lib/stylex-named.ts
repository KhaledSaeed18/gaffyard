import { create } from '@stylexjs/stylex'; // expect: stylex-namespace-import
import stylexDefault from '@stylexjs/stylex'; // expect: stylex-namespace-import
import * as sx from '@stylexjs/stylex'; // expect: stylex-namespace-import
import type { StyleXStyles } from '@stylexjs/stylex'; // expect: stylex-namespace-import

export const lazy = import('@stylexjs/stylex'); // expect: stylex-namespace-import
export { props } from '@stylexjs/stylex'; // expect: stylex-namespace-import, noBarrelFile
export const used = [create, stylexDefault, sx];
export type Used = StyleXStyles;
