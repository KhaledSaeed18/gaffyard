import './zod-setup.ts';
import { z } from 'zod';

/**
 * Schema for one kind of entity id, such as `ord_01jfz…`. The brand makes ids of different kinds
 * incompatible, and makes a plain string unusable where an id is expected (rule T4).
 *
 * @example
 * export const orderIdSchema = idSchema('ord', 'OrderId');
 * export type OrderId = z.infer<typeof orderIdSchema>;
 */
export function idSchema<const Prefix extends string, const Brand extends string>(
  prefix: Prefix,
  brand: Brand,
) {
  return z
    .templateLiteral([z.literal(prefix), '_', z.string().regex(/^[0-9a-z]+$/)], {
      error: `Expected an ${brand} that starts with "${prefix}_"`,
    })
    .brand<Brand>();
}
