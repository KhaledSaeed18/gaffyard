import { stylexPostcssOptions } from '../../tooling/stylex/options.mjs';

/** Used by the browser tests only: the app compiles this package's StyleX itself. */
export default {
  plugins: {
    '@stylexjs/postcss-plugin': {
      ...stylexPostcssOptions({
        include: ['{src,templates,test}/**/*.{ts,tsx}'],
        exclude: ['**/*.test.{ts,tsx}'],
      }),
      cwd: import.meta.dirname,
    },
  },
};
