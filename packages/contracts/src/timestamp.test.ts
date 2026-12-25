import { describe, expect, expectTypeOf, it } from 'vitest';
import { type UtcTimestamp, utcTimestampSchema } from './timestamp.ts';

describe('utcTimestampSchema', () => {
  it('accepts what toISOString writes', () => {
    const written = new Date(0).toISOString();
    expect(utcTimestampSchema.parse(written)).toBe(written);
  });

  it.each([
    '2026-12-25T10:00:00.000+02:00',
    '2026-12-25T10:00:00.000',
    '2026-12-25T10:00:00Z',
    '2026-12-25T10:00:00.000z',
    '2026-12-25t10:00:00.000Z',
    '2026-02-30T10:00:00.000Z',
    '2026-12-25',
    '',
  ])('rejects %j', (value) => {
    expect(utcTimestampSchema.safeParse(value).success).toBe(false);
  });

  it('is not a plain string', () => {
    expectTypeOf<string>().not.toExtend<UtcTimestamp>();
  });
});
