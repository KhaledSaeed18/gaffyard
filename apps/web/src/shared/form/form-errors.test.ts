import { expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError } from '@/shared/api/api-error';
import { apiFieldErrors, schemaErrors } from './form-errors';

const schema = z.object({ address: z.object({ city: z.string().min(1).max(3) }) });

it('has the first error of each field by its path, and null for a valid form', () => {
  expect(schemaErrors(schema, { address: { city: '' } })).toEqual({
    fields: { 'address.city': 'required' },
  });
  expect(schemaErrors(schema, { address: { city: 'Oz' } })).toBeNull();
});

it('takes the errors of the fields from the API, also with a code that is newer than the app', () => {
  const error = new ApiError('validation_failed', {
    fieldErrors: {
      name: [
        { code: 'taken', message: 'Taken' },
        { code: 'too_long', message: 'Long' },
      ],
      city: [{ code: 'haunted', message: 'New' }],
      street: [],
    },
  });
  expect(apiFieldErrors(error)).toEqual({ fields: { name: 'taken', city: 'invalid' } });
  expect(apiFieldErrors(new ApiError('internal_error'))).toEqual({ fields: {} });
});
