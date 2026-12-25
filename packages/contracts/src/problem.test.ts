import { describe, expect, it } from 'vitest';
import { type Problem, problemSchema } from './problem.ts';

const conflict: Problem = {
  type: 'https://gaffyard.example/problems/code-taken',
  title: 'Code is already used',
  status: 409,
  detail: 'Another location uses CAI.',
  instance: '/api/v1/locations',
  code: 'location_code_taken',
  fieldErrors: { 'address.code': [{ code: 'taken', message: 'CAI is already used.' }] },
  correlationId: '01jfz8k3',
};

describe('problemSchema', () => {
  it('accepts a full problem', () => {
    expect(problemSchema.parse(conflict)).toEqual(conflict);
  });

  it('defaults type to about:blank and drops unknown members', () => {
    expect(
      problemSchema.parse({ title: 'Not found', status: 404, code: 'not_found', traceId: 'x' }),
    ).toEqual({ type: 'about:blank', title: 'Not found', status: 404, code: 'not_found' });
  });

  it.each(['about:blank', '/problems/code-taken', '#taken', 'urn:problem:caf%C3%A9'])(
    'accepts the type %j',
    (type) => {
      expect(problemSchema.parse({ ...conflict, type }).type).toBe(type);
    },
  );

  it.each([
    { type: '' },
    { type: 'code taken' },
    { type: '100%' },
    { instance: '' },
    { correlationId: '' },
    { status: 200 },
    { status: 600 },
    { code: undefined },
    { code: 'Not Found' },
    { fieldErrors: { code: [] } },
    { fieldErrors: { code: ['taken'] } },
  ])('rejects %j', (change) => {
    expect(problemSchema.safeParse({ ...conflict, ...change }).success).toBe(false);
  });
});
