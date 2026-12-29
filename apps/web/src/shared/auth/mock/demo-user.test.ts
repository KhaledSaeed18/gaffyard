import { userIdSchema } from '@gaffyard/contracts/session';
import { describe, expect, it } from 'vitest';
import { demoSession, readDemoUser, sessionSeconds } from './demo-user';

const now = Date.UTC(2026, 11, 27, 9);
const end = now + sessionSeconds * 1000;
const value = demoSession(userIdSchema.parse('usr_1a'), now);

it('finds the user among other cookies until the session ends, which is after eight hours', () => {
  const cookies = `gy-mode=dark; gy-demo-user=${value}; other=1`;
  expect(readDemoUser(cookies, now)).toBe('usr_1a');
  expect(readDemoUser(cookies, end - 1)).toBe('usr_1a');
  expect(readDemoUser(cookies, end)).toBeUndefined();
  expect(sessionSeconds).toBe(28_800);
});

describe('a cookie that is not one of ours', () => {
  it.each([
    '',
    'gy-demo-user=',
    'gy-demo-user=usr_1a',
    'gy-demo-user=usr_1a.',
    'gy-demo-user=usr_1a.soon',
    'gy-demo-user=usr_1a.99999999999999999999',
    'gy-demo-user=loc_1a.9999999999',
    'gy-demo-user=usr_.9999999999',
    'gy-demo-user=xusr_1a.9999999999',
    'gy-demo-user=usr_1A.9999999999',
    'gy-demo-user=usr_<script>.9999999999',
    'my-gy-demo-user=usr_1a.9999999999',
    'gy-demo-user=usr_1a.9999999999.x',
  ])('is no session: %s', (cookies) => {
    expect(readDemoUser(cookies, now)).toBeUndefined();
  });
});
