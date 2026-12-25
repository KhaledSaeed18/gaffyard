import { stylexPostcssOptions } from '../../tooling/stylex/options.mjs';
import { stylexAliases } from './stylex-aliases.mjs';

export default {
  plugins: {
    '@stylexjs/postcss-plugin': stylexPostcssOptions({
      include: ['src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
      aliases: stylexAliases,
    }),
  },
};
