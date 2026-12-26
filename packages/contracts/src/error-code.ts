import type { Problem } from './problem.ts';

/**
 * Every problem of the API: its stable `code`, its status and its title. A title is for developers, in
 * English only. The UI shows a text of its own catalogues for the code (rules D8 and I1).
 */
export const apiProblems = {
  invalid_request: { status: 400, title: 'The request is malformed' },
  invalid_cursor: { status: 400, title: 'The cursor does not belong to this list' },
  unauthenticated: { status: 401, title: 'There is no session' },
  forbidden: { status: 403, title: 'The session has no permission for this' },
  route_not_found: { status: 404, title: 'There is no such endpoint' },
  location_not_found: { status: 404, title: 'There is no such location' },
  version_conflict: { status: 409, title: 'The record has changed since it was read' },
  location_name_taken: { status: 409, title: 'Another location has this name' },
  last_location: { status: 409, title: 'The last location cannot be deleted' },
  payload_too_large: { status: 413, title: 'The body is too long' },
  unsupported_media_type: { status: 415, title: 'The body has to be application/json' },
  validation_failed: { status: 422, title: 'Some fields are not valid' },
  rate_limited: { status: 429, title: 'Too many requests in a short time' },
  internal_error: { status: 500, title: 'The server failed to answer' },
} as const satisfies Record<string, { status: number; title: string }>;

export type ApiProblemCode = keyof typeof apiProblems;

export function isApiProblemCode(value: unknown): value is ApiProblemCode {
  return typeof value === 'string' && Object.hasOwn(apiProblems, value);
}

/** The body of a problem response, which has the media type `application/problem+json`. */
export function apiProblem(
  code: ApiProblemCode,
  extension: Pick<Problem, 'fieldErrors' | 'correlationId'> = {},
): Problem {
  return { type: 'about:blank', ...apiProblems[code], code, ...extension };
}
