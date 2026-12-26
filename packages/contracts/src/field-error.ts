import type { z } from 'zod';
import type { Problem } from './problem.ts';

/**
 * Why a field was rejected. The form and the API use the same codes, because both check with the same
 * schema (rule F1), and the UI has a text for each of them (rule D8).
 */
const fieldErrorCodes = [
  'required',
  'too_short',
  'too_long',
  'too_small',
  'too_big',
  'invalid_format',
  'invalid_time',
  'closes_before_opens',
  'taken',
  'invalid',
] as const;

export type FieldErrorCode = (typeof fieldErrorCodes)[number];

type FieldErrors = NonNullable<Problem['fieldErrors']>;

/** For a rule of our own: `refine(…, rejectWith('closes_before_opens'))`. */
export function rejectWith(code: FieldErrorCode) {
  return { params: { code } };
}

export function isFieldErrorCode(value: unknown): value is FieldErrorCode {
  return fieldErrorCodes.some((code) => code === value);
}

/** Zod's issues in the terms of the contract. The messages of Zod are English, and for developers. */
function fieldErrorCode(issue: z.core.$ZodIssue): FieldErrorCode {
  switch (issue.code) {
    case 'too_small':
      if (issue.origin !== 'string') {
        return 'too_small';
      }
      return issue.minimum === 1 ? 'required' : 'too_short';
    case 'too_big':
      return issue.origin === 'string' ? 'too_long' : 'too_big';
    case 'invalid_format':
      return 'invalid_format';
    case 'custom':
      return isFieldErrorCode(issue.params?.code) ? issue.params.code : 'invalid';
    case 'invalid_type':
      return 'input' in issue && issue.input == null ? 'required' : 'invalid';
    case 'invalid_value':
    case 'not_multiple_of':
    case 'unrecognized_keys':
    case 'invalid_union':
    case 'invalid_key':
    case 'invalid_element':
      return 'invalid';
  }
}

/**
 * The `fieldErrors` of a problem, keyed by the dotted path of each field. Parse with `reportInput`: Zod
 * leaves out the input without it, and a value that is missing is then only `invalid`.
 */
export function fieldErrorsOf(error: z.core.$ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.');
    errors[path] = [
      ...(errors[path] ?? []),
      { code: fieldErrorCode(issue), message: issue.message },
    ];
  }
  return errors;
}
