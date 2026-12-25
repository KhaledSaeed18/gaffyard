import { cookies } from 'next/headers';

// Only the file next to this one may write a cookie this way.
export const store = (mode: string) => {
  document.cookie = `other=${mode}`; // expect: noDocumentCookie
};

export function storeInCookieStore(value: string) {
  cookieStore.set('x', value); // expect: noRestrictedGlobals
  window.cookieStore.set('x', value); // expect: no-cookie-store
  globalThis['cookieStore'].set('x', value); // expect: no-cookie-store
  const { cookieStore: store } = window; // expect: no-cookie-store
  return store;
}

// Allowed: a variable of that name for the cookies of a request, as in the docs of Next.js.
export async function readSession() {
  const cookieStore = await cookies();
  return cookieStore.get('session');
}
