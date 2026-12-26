import { expect, it } from 'vitest';
import { apiProblem, apiProblems, isApiProblemCode } from './error-code.ts';
import { problemSchema } from './problem.ts';

it('describes every code as a valid problem', () => {
  const codes = Object.keys(apiProblems).filter(isApiProblemCode);
  expect(codes).toHaveLength(Object.keys(apiProblems).length);
  for (const code of codes) {
    const problem = apiProblem(code, { correlationId: '01jfz8k3' });
    expect(problemSchema.parse(problem)).toEqual(problem);
    expect(problem).toMatchObject({ code, correlationId: '01jfz8k3' });
  }
});

it.each(['toString', 'unknown', 404, null])('does not know the code %j', (value) => {
  expect(isApiProblemCode(value)).toBe(false);
});
