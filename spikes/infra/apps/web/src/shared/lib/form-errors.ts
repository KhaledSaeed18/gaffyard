import { ApiError } from '@/shared/api/api-error';

/** Turns a problem-details error into the result shape of a TanStack Form validator. */
export function toFormErrors(error: unknown): { form: string; fields: Record<string, string> } {
  if (!(error instanceof ApiError)) throw error;
  const fields = Object.fromEntries(
    Object.entries(error.fieldErrors).flatMap(([path, messages]) =>
      messages[0] === undefined ? [] : [[path, messages[0]]],
    ),
  );
  return { form: error.message, fields };
}
