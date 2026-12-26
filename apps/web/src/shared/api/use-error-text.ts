'use client';

import { useTranslations } from 'next-intl';
import { ApiError } from './api-error';

/**
 * The text of an error for a visitor, from its code (rule D8). The title and the detail of the problem
 * are English and for developers. Needs the messages `apiErrors`.
 */
export function useErrorText(): (error: ApiError) => string {
  const t = useTranslations('apiErrors');
  return (error) => {
    // TanStack Query does not check the type, and an error of our own code can get here too.
    const { code, correlationId } =
      error instanceof ApiError ? error : new ApiError('internal_error', { cause: error });
    return code === 'internal_error' && correlationId !== undefined
      ? `${t(code)} ${t('reference', { id: correlationId })}`
      : t(code);
  };
}
