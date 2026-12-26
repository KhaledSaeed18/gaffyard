import { expect, it } from 'vitest';
import { correlationIdOf } from './correlation-id';

it('finds the id that the API gave', () => {
  expect(correlationIdOf(Object.assign(new Error('x'), { correlationId: 'req_1' }))).toBe('req_1');
});

it.each([
  ['an error without one', Object.assign(new Error('secret'), { digest: '123' })],
  ['an empty one', { correlationId: '' }],
  ['one that is no text', { correlationId: { a: 1 } }],
  ['a thrown text', 'req_1'],
  ['nothing', null],
])('shows nothing for %s', (_name, error) => {
  expect(correlationIdOf(error)).toBeUndefined();
});
