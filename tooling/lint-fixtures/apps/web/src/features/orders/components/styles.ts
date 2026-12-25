import { colorVars, spacingVars } from '@astryxdesign/core/theme/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const wrong = stylex.create({
  literals: {
    color: '#fff', // expect: no-stylex-literals
    backgroundColor: 'rgb(0 0 0 / 50%)', // expect: no-stylex-literals
    borderColor: 'oklch(0.7 0.1 200)', // expect: no-stylex-literals
    boxShadow: `0 0 4px ${colorVars['--color-border']}`, // expect: no-stylex-literals
    padding: '12px', // expect: no-stylex-literals
    margin: '-0.5rem', // expect: no-stylex-literals
    gap: 8, // expect: no-stylex-literals
    transitionDuration: '200ms', // expect: no-stylex-literals
    outlineOffset: '1.5em', // expect: no-stylex-literals
    fontSize: '14pt', // expect: no-stylex-literals
    animationDuration: '0.2s', // expect: no-stylex-literals
    caretColor: 'rgba(0, 0, 0, 0.5)', // expect: no-stylex-literals
    accentColor: 'hsl(200 50% 50%)', // expect: no-stylex-literals
    outlineColor: 'hwb(200 0% 0%)', // expect: no-stylex-literals
    fill: 'lab(50% 0 0)', // expect: no-stylex-literals
    stroke: 'lch(50% 0 0)', // expect: no-stylex-literals
    stopColor: 'oklab(50% 0 0)', // expect: no-stylex-literals
    floodColor: 'color(display-p3 1 0 0)', // expect: no-stylex-literals
    inlineSize: {
      default: '100%',
      '@media (width >= 768px)': 'calc(100% - 16px)', // expect: no-stylex-literals
    },
  },
  physical: {
    marginLeft: spacingVars['--spacing-2'], // expect: no-physical-properties
    paddingRight: spacingVars['--spacing-2'], // expect: no-physical-properties
    borderLeftColor: colorVars['--color-border'], // expect: no-physical-properties
    borderTopLeftRadius: 0, // expect: no-physical-properties
    left: 0, // expect: no-physical-properties
    right: 0, // expect: no-physical-properties
    marginRight: 0, // expect: no-physical-properties
    paddingLeft: 0, // expect: no-physical-properties
    scrollMarginLeft: 0, // expect: no-physical-properties
    scrollPaddingRight: 0, // expect: no-physical-properties
    borderRightWidth: 0, // expect: no-physical-properties
    borderBottomRightRadius: 0, // expect: no-physical-properties
    textAlign: 'right', // expect: no-physical-properties
    float: 'left', // expect: no-physical-properties
    clear: 'right', // expect: no-physical-properties
  },
});

export const fade = stylex.keyframes({
  from: { color: '#000' }, // expect: no-stylex-literals
  to: { left: 0 }, // expect: no-physical-properties
});

export const right = stylex.create({
  tokens: {
    color: colorVars['--color-accent'],
    paddingInlineStart: spacingVars['--spacing-2'],
    marginInline: 'auto',
    inlineSize: { default: '100%', '@media (width >= 768px)': '50%' },
    flexGrow: 1,
    opacity: 0.5,
    insetInlineStart: 0,
    zIndex: 10,
    textAlign: 'start',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  },
});
