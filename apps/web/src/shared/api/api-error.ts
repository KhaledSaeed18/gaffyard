import type { ApiProblemCode } from '@gaffyard/contracts/error-code';
import type { Problem } from '@gaffyard/contracts/problem';

/**
 * A code of the contract, or what the client finds out by itself: that no answer of the API came, that
 * it is not in the contract, or that this page is older than the data and has to be loaded again.
 */
export type ApiErrorCode = ApiProblemCode | 'network_error' | 'unexpected_answer' | 'page_outdated';

interface ApiErrorDetails {
  readonly fieldErrors?: Problem['fieldErrors'];
  /** The HTTP status. There is none when no answer came. */
  readonly status?: number;
  /** Finds this one failure in the logs of the server. */
  readonly correlationId?: string | undefined;
  readonly cause?: unknown;
}

/** The only error that a query or a mutation fails with. The UI branches on `code` (rule D8). */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly code: ApiErrorCode;
  readonly fieldErrors: NonNullable<Problem['fieldErrors']>;
  readonly status: number | undefined;
  readonly correlationId: string | undefined;

  constructor(
    code: ApiErrorCode,
    { fieldErrors, status, correlationId, cause }: ApiErrorDetails = {},
  ) {
    super(code, { cause });
    this.code = code;
    this.fieldErrors = fieldErrors ?? {};
    this.status = status;
    this.correlationId = correlationId;
  }
}

/** Whether the same request may work a moment later. After `rate_limited` it would only add to them. */
export function isTransient(error: Error): boolean {
  return !(error instanceof ApiError) || transientCodes.has(error.code);
}

const transientCodes: ReadonlySet<ApiErrorCode> = new Set(['network_error', 'internal_error']);
