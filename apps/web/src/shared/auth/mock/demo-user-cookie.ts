import { demoSession, demoUserCookie, readDemoUser, sessionSeconds } from './demo-user';

/*
 * The second file that may use `document.cookie` (DEC-58). The cookie is not `HttpOnly`, because the mock
 * API runs in the page and has to read it there. Where cookies are not available, as in a sandboxed
 * frame, `document.cookie` throws.
 */

export function storeDemoUser(userId: string): void {
  write(demoSession(userId, Date.now()), sessionSeconds);
}

export function removeDemoUser(): void {
  write('', 0);
}

function write(value: string, seconds: number) {
  const secure = window.location.protocol === 'https:' ? '; secure' : '';
  try {
    document.cookie = `${demoUserCookie}=${value}; path=/; max-age=${seconds}; samesite=lax${secure}`;
  } catch {
    // Then there is no session, which whoever reads it finds out.
  }
}

export function storedDemoUser(): string | undefined {
  try {
    return readDemoUser(document.cookie, Date.now());
  } catch {
    return undefined;
  }
}
