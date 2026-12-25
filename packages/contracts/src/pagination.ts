import { z } from 'zod';

const maxPageSize = 100;
const defaultPageSize = 25;

/** Opaque: a client only sends back what it received. */
const cursorSchema = z.string().min(1);

/** The `cursor` and `limit` query parameters of every list endpoint. */
export const pageQuerySchema = z.object({
  cursor: cursorSchema.optional(),
  limit: z.coerce.number().int().min(1).max(maxPageSize).default(defaultPageSize),
});

/** The response envelope of every list endpoint. `nextCursor` is null on the last page. */
export function pageSchema<Item extends z.ZodType>(item: Item) {
  return z.object({
    items: z.array(item),
    nextCursor: cursorSchema.nullable(),
    total: z.int().nonnegative().optional(),
  });
}
