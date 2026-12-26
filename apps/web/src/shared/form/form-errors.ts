import {
  type FieldErrorCode,
  fieldErrorsOf,
  isFieldErrorCode,
} from '@gaffyard/contracts/field-error';
import type { z } from 'zod';
import type { ApiError } from '@/shared/api/api-error';

/** What a validator of TanStack Form returns: the first error of each field, by its dotted path. */
interface FormErrors {
  readonly fields: Record<string, FieldErrorCode>;
}

/** Checks a whole form with the schema of the contract (rule F1). Null when it is valid. */
export function schemaErrors(schema: z.ZodType, value: unknown): FormErrors | null {
  const { error } = schema.safeParse(value, { reportInput: true });
  return error ? { fields: firstCodes(fieldErrorsOf(error)) } : null;
}

/** To take back what the API said about the last try. */
export const noFieldErrors: FormErrors = { fields: {} };

/** The errors that the API found in single fields, or null when the problem is another one. */
export function apiFieldErrors({ fieldErrors }: ApiError): FormErrors | null {
  const fields = firstCodes(fieldErrors);
  return Object.keys(fields).length > 0 ? { fields } : null;
}

function firstCodes(fieldErrors: ApiError['fieldErrors']): FormErrors['fields'] {
  return Object.fromEntries(
    Object.entries(fieldErrors).flatMap(([path, [first]]) =>
      first ? [[path, isFieldErrorCode(first.code) ? first.code : 'invalid']] : [],
    ),
  );
}
