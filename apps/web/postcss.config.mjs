import { stylexPostcssOptions } from '../../tooling/stylex/options.mjs';
import { stylexAliases } from './stylex-aliases.mjs';

export default {
  plugins: {
    '@stylexjs/postcss-plugin': stylexPostcssOptions({
      include: ['src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
      // `**` does not match a path that starts with `../`, so packages/ui needs its own pattern.
      exclude: ['**/*.test.{ts,tsx}', '../../packages/ui/src/**/*.test.{ts,tsx}'],
      aliases: stylexAliases,
    }),
  },
};
