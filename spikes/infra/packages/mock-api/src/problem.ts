import type { Problem } from '@spike/contracts/problem';
import type { z } from 'zod';

export function problemResponse(problem: Omit<Problem, 'type'>): Response {
  const body: Problem = { type: `https://gaffyard.example/problems/${problem.code}`, ...problem };
  return new Response(JSON.stringify(body), {
    status: problem.status,
    headers: { 'content-type': 'application/problem+json' },
  });
}

export function validationProblem(error: z.ZodError): Response {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.');
    fieldErrors[path] = [...(fieldErrors[path] ?? []), issue.message];
  }
  return problemResponse({
    title: 'Validation failed',
    status: 422,
    code: 'validation_failed',
    fieldErrors,
  });
}
