import * as stylex from '@stylexjs/stylex';

export const tokens = stylex.defineVars({
  '--color-error': 'red', // expect: no-stylex-custom-property-keys
  gutter: 'inherit',
});

export const constants = stylex.defineConsts({
  '--breakpoint': 'none', // expect: no-stylex-custom-property-keys
});
