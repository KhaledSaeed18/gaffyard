import { expectTypeOf, it } from 'vitest';
import type { InlineScript } from './inline-script';

it('takes no props, so no other code can be put into it', () => {
  expectTypeOf<typeof InlineScript>().parameters.toEqualTypeOf<[]>();
});
