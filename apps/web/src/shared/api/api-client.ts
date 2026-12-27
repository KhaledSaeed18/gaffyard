import { apiPrefix, type Endpoint, type TextSchema } from '@gaffyard/contracts/endpoint';
import { type ApiProblemCode, isApiProblemCode } from '@gaffyard/contracts/error-code';
import { problemSchema } from '@gaffyard/contracts/problem';
import type { z } from 'zod';
import { ApiError } from './api-error';
import { mockApiReady } from './mock/mock-host';

interface AnyRequest {
  readonly params?: Readonly<Record<string, string | undefined>>;
  readonly query?: Readonly<Record<string, string | undefined>>;
  readonly body?: unknown;
  /** From TanStack Query, which aborts a request that nobody waits for any more. */
  readonly signal?: AbortSignal;
}

/** Needed where the endpoint needs it, and not there to forget. */
type Part<Name extends string, Input> = undefined extends Input
  ? unknown
  : Record<string, never> extends Input
    ? { readonly [Key in Name]?: Input }
    : { readonly [Key in Name]: Input };

type RequestOf<
  Params extends z.ZodType,
  Query extends z.ZodType,
  Body extends z.ZodType,
> = AnyRequest &
  Part<'params', z.input<Params>> &
  Part<'query', z.input<Query>> &
  Part<'body', z.input<Body>>;

/**
 * Calls an endpoint of the contract and checks the answer, in production too: it is the one place where
 * data from outside gets its type (rule T5). Fails with an `ApiError`, or with the reason of the signal.
 * Only `features/<name>/api` and `shared/api` may use it (rule D2).
 */
export async function callApi<
  Params extends TextSchema,
  Query extends TextSchema,
  Body extends z.ZodType,
  Answer extends z.ZodType,
>(
  endpoint: Endpoint<Params, Query, Body, Answer>,
  request: RequestOf<Params, Query, Body>,
): Promise<z.output<Answer>> {
  const url = urlOf(endpoint, request);
  await mockApiReady();
  const response = await send(endpoint.method, url, request);
  // An answer with 204 has no body.
  const body = response.status === 204 ? undefined : await readJson(response, request.signal);
  if (!response.ok) {
    throw problemOf(response.status, body);
  }
  const answer = endpoint.answer.safeParse(body);
  if (!answer.success) {
    throw new ApiError('unexpected_answer', { status: response.status, cause: answer.error });
  }
  return answer.data;
}

function urlOf({ path }: Pick<Endpoint, 'path'>, { params = {}, query = {} }: AnyRequest): string {
  const pathname = path.replace(/\{(\w+)\}/g, (_match, name) => {
    const value = params[name];
    if (!value) {
      // Without it, the request would go to another endpoint: that of the whole list.
      throw new Error(`${path} needs the parameter ${name}`);
    }
    return encodeURIComponent(value);
  });
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) {
      search.set(name, value);
    }
  }
  return `${apiPrefix}${pathname}${search.size > 0 ? `?${search}` : ''}`;
}

const timeoutMs = 30_000;

async function send(
  method: Endpoint['method'],
  url: string,
  { body, signal }: AnyRequest,
): Promise<Response> {
  const timeout = AbortSignal.timeout(timeoutMs);
  try {
    // The API has the origin of the page: each tenant has a host of its own.
    return await fetch(url, {
      method,
      headers: {
        Accept: 'application/json, application/problem+json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      // It holds until the body is read.
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (cause) {
    signal?.throwIfAborted();
    throw new ApiError('network_error', { cause });
  }
}

/**
 * The API answers in JSON only. Anything else comes from what is in between, such as a proxy or the
 * sign-in page of a public network, or it broke off.
 */
async function readJson(response: Response, signal: AbortSignal | undefined): Promise<unknown> {
  try {
    return await response.json();
  } catch (cause) {
    signal?.throwIfAborted();
    const { status } = response;
    throw new ApiError(codeOfStatus(status) ?? 'network_error', { status, cause });
  }
}

function problemOf(status: number, body: unknown): ApiError {
  const fallback = codeOfStatus(status) ?? 'unexpected_answer';
  const problem = problemSchema.safeParse(body);
  if (!problem.success) {
    return new ApiError(fallback, { status, cause: problem.error });
  }
  const { code, fieldErrors, correlationId } = problem.data;
  return new ApiError(isApiProblemCode(code) ? code : fallback, {
    fieldErrors,
    status,
    correlationId,
    cause: problem.data,
  });
}

/** For an answer without a known code. These say enough by their status. */
function codeOfStatus(status: number): ApiProblemCode | undefined {
  if (status >= 500) {
    return 'internal_error';
  }
  return statusCodes[status];
}

const statusCodes: Readonly<Record<number, ApiProblemCode>> = {
  401: 'unauthenticated',
  413: 'payload_too_large',
  415: 'unsupported_media_type',
  429: 'rate_limited',
};
