import { type ApiProblemCode, apiProblem } from '@gaffyard/contracts/error-code';
import type { Problem } from '@gaffyard/contracts/problem';

/**
 * A problem as the API answers with it. Apart from the handlers, because the route for unknown paths
 * uses it in every build, also in those that have no handlers on the server.
 */
export function problemResponse(
  code: ApiProblemCode,
  fieldErrors?: Problem['fieldErrors'],
): Response {
  const problem = apiProblem(code, {
    correlationId: crypto.randomUUID(),
    ...(fieldErrors && { fieldErrors }),
  });
  return Response.json(problem, {
    status: problem.status,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/problem+json' },
  });
}
