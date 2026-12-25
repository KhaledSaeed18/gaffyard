import { describe, expect, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import { idSchema } from './id.ts';

const orderIdSchema = idSchema('ord', 'OrderId');
const assetIdSchema = idSchema('ast', 'AssetId');
type OrderId = z.infer<typeof orderIdSchema>;
type AssetId = z.infer<typeof assetIdSchema>;

describe('idSchema', () => {
  it('accepts an id with its own prefix', () => {
    expect(orderIdSchema.parse('ord_01jfz8k3')).toBe('ord_01jfz8k3');
  });

  it.each(['ast_01jfz8k3', 'ord_', 'ord', 'ord_AB', 'ord_a b', ' ord_a', 'ord_a\n', '', 7])(
    'rejects %j',
    (value) => {
      expect(orderIdSchema.safeParse(value).success).toBe(false);
    },
  );

  it('names the expected prefix in its message', () => {
    expect(orderIdSchema.safeParse('x').error?.issues[0]?.message).toBe(
      'Expected an OrderId that starts with "ord_"',
    );
  });

  it('keeps id types apart', () => {
    expectTypeOf<OrderId>().not.toExtend<AssetId>();
    expectTypeOf<string>().not.toExtend<OrderId>();
    expectTypeOf<`ord_${string}`>().not.toExtend<OrderId>();
    expectTypeOf<OrderId>().toExtend<string>();
  });
});
