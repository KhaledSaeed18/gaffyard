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
      ? t('internalErrorWithReference', { id: correlationId })
      : t(code);
  };
}

interface Retry {
  readonly label: string;
  readonly onRetry: () => void;
  readonly isPending?: boolean;
}

/**
 * The button below an error. It is the one that is given, unless no request of this page can work any
 * more: then it loads the page again.
 */
export function useErrorRetry(): (error: ApiError, retry: Retry) => Retry {
  const t = useTranslations('apiErrors');
  return (error, retry) =>
    error.code === 'page_outdated'
      ? { label: t('reload'), onRetry: () => window.location.reload() }
      : retry;
}
