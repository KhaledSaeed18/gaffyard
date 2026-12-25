import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { pageQuerySchema, pageSchema } from './pagination.ts';

describe('pageQuerySchema', () => {
  it('reads query strings and fills in the default limit', () => {
    expect(pageQuerySchema.parse({ cursor: 'abc', limit: '10' })).toEqual({
      cursor: 'abc',
      limit: 10,
    });
    expect(pageQuerySchema.parse({})).toEqual({ limit: 25 });
  });

  it.each(['1', '100'])('accepts the limit %j', (limit) => {
    expect(pageQuerySchema.parse({ limit }).limit).toBe(Number(limit));
  });

  it.each([
    ...['0', '101', '2.5', 'many', '', ' 5', '-5', '+5', '1e1', '0x10', '٥', '9'.repeat(400)],
    ...[5, true, null, ['5']],
  ])('rejects the limit %j', (limit) => {
    expect(pageQuerySchema.safeParse({ limit }).success).toBe(false);
  });
});

describe('pageSchema', () => {
  const schema = pageSchema(z.object({ name: z.string() }));

  it('accepts a middle page and a last page', () => {
    const middle = { items: [{ name: 'Fresnel 650' }], nextCursor: 'abc', total: 2 };
    const last = { items: [], nextCursor: null };
    expect(schema.parse(middle)).toEqual(middle);
    expect(schema.parse(last)).toEqual(last);
  });

  it.each([
    { items: [{ name: 1 }], nextCursor: null },
    { items: [] },
    { items: [], nextCursor: '' },
    { items: [], nextCursor: null, total: -1 },
  ])('rejects %j', (page) => {
    expect(schema.safeParse(page).success).toBe(false);
  });
});
