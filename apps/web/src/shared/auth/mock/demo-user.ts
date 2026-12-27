import type { UserId } from '@gaffyard/contracts/session';

/**
 * The carrier of the demo session: which demo user the visitor has chosen. It is NOT security. Anyone
 * can write another id into it, which is no more than the sign-in page offers. It has no name, role or
 * permission in it: those are looked up.
 */
export const demoUserCookie = 'gy-demo-user';

/** From the moment of signing in. Using the app does not make it longer. */
export const sessionSeconds = 8 * 60 * 60;

/** The value of the cookie: who, and until when, in seconds since 1970. */
export function demoSession(userId: UserId, now: number): string {
  return `${userId}.${Math.floor(now / 1000) + sessionSeconds}`;
}

const stored = new RegExp(`(?:^|; )${demoUserCookie}=([^.;]+)\\.(\\d{1,12})(?:;|$)`);

/** The rule of `userIdSchema`, without the library behind it, which is 33 kB on a page. */
const isUserId = (value: string): value is UserId => /^usr_[0-9a-z]+$/.test(value);

/**
 * The id in the text of `document.cookie`, unless the session has ended. For the browser only: the end
 * is by its clock, and that of a server can be hours apart (DEC-59). Whether the tenant has such a user
 * is for the reader to look up.
 */
export function readDemoUser(cookies: string, now: number): UserId | undefined {
  const [, userId = '', end] = stored.exec(cookies) ?? [];
  return Number(end) * 1000 > now && isUserId(userId) ? userId : undefined;
}
