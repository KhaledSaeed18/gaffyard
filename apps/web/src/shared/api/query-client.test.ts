import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError, type ApiErrorCode } from './api-error';
import { createQueryClient, getQueryClient } from './query-client';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it.each<[ApiErrorCode, number]>([
  ['network_error', 3],
  ['internal_error', 3],
  ['forbidden', 1],
  ['version_conflict', 1],
  ['unexpected_answer', 1],
])('asks for %s %i times', async (code, times) => {
  const queryFn = vi.fn(() => Promise.reject(new ApiError(code)));
  const client = createQueryClient();
  // `fetchQuery` never tries again by itself, a component does.
  const { retry } = client.getDefaultOptions().queries ?? {};
  const query = client.fetchQuery({ queryKey: ['x'], queryFn, ...(retry && { retry }) });
  const failure = expect(query).rejects.toMatchObject({ code });
  await vi.runAllTimersAsync();
  await failure;
  expect(queryFn).toHaveBeenCalledTimes(times);
});

it('gives each request on the server a client of its own', () => {
  expect(getQueryClient()).not.toBe(getQueryClient());
});
