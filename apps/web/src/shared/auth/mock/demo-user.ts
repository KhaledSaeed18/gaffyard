/**
 * The carrier of the demo session: which demo user the visitor has chosen. It is NOT security. Anyone
 * can write another id into it, which is no more than the sign-in page offers. It has no name, role or
 * permission in it: those are looked up.
 */
export const demoUserCookie = 'gy-demo-user';

/** From the moment of signing in. Using the app does not make it longer. */
export const sessionSeconds = 8 * 60 * 60;

/** The value of the cookie: who, and until when, in seconds since 1970. */
export function demoSession(userId: string, now: number): string {
  return `${userId}.${Math.floor(now / 1000) + sessionSeconds}`;
}

const stored = new RegExp(`(?:^|; )${demoUserCookie}=(usr_[0-9a-z]+)\\.(\\d{1,12})(?:;|$)`);

/**
 * The id in the text of `document.cookie` or of a `Cookie` header, unless the session has ended. The
 * browser drops the cookie at the same time by its own clock; this one can be moved in a test. Whether
 * there is such a user is for the reader to look up.
 */
export function readDemoUser(cookies: string, now: number): string | undefined {
  const [, userId, end] = stored.exec(cookies) ?? [];
  return Number(end) * 1000 > now ? userId : undefined;
}
