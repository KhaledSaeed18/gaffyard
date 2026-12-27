import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { type FieldErrorCode, fieldErrorsOf, rejectWith } from './field-error.ts';
import { problemSchema } from './problem.ts';

const codesOf = (schema: z.ZodType, value: unknown) => {
  const { error } = schema.safeParse(value, { reportInput: true });
  return error
    ? Object.fromEntries(
        Object.entries(fieldErrorsOf(error)).map(([path, errors]) => [
          path,
          errors.map(({ code }) => code),
        ]),
      )
    : {};
};

describe('fieldErrorsOf', () => {
  it.each<[string, z.ZodType, unknown, FieldErrorCode]>([
    ['an empty text', z.string().min(1), '', 'required'],
    ['a short text', z.string().min(3), 'ab', 'too_short'],
    ['a long text', z.string().max(3), 'abcd', 'too_long'],
    ['a small number', z.number().min(0), -1, 'too_small'],
    ['a big number', z.number().max(9), 10, 'too_big'],
    ['a wrong format', z.string().regex(/^a$/), 'b', 'invalid_format'],
    ['another type', z.string(), 1, 'invalid'],
    ['an empty number', z.number(), null, 'required'],
    ['a missing value', z.number(), undefined, 'required'],
    ['a value that is no option', z.enum(['a']), 'b', 'invalid'],
    ['a rule of our own', z.string().refine(() => false, rejectWith('taken')), 'a', 'taken'],
    ['a rule without a code', z.string().refine(() => false), 'a', 'invalid'],
  ])('has a code for %s', (_name, schema, value, code) => {
    expect(codesOf(z.object({ field: schema }), { field: value })).toEqual({ field: [code] });
  });

  it('has the dotted path of a nested field, with all of its errors', () => {
    const schema = z.object({
      address: z.object({
        city: z
          .string()
          .min(2)
          .regex(/^[A-Z]/),
      }),
    });
    expect(codesOf(schema, { address: { city: 'a' } })).toEqual({
      'address.city': ['too_short', 'invalid_format'],
    });
  });

  it('gives what a problem can carry', () => {
    const { error } = z.object({ name: z.string().min(1) }).safeParse({ name: '' });
    const fieldErrors = error && fieldErrorsOf(error);
    const problem = { title: 'Invalid', status: 422, code: 'validation_failed', fieldErrors };
    expect(problemSchema.parse(problem)).toMatchObject({ fieldErrors });
  });
});
