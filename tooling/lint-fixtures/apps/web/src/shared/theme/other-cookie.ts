import { cookies } from 'next/headers';

// Only the file next to this one may use a cookie this way.
export const store = (mode: string) => {
  document.cookie = `other=${mode}`; // expect: noDocumentCookie
};

export function read() {
  const { cookie } = document; // expect: no-document-cookie
  const { cookie: renamed } = window.document; // expect: no-document-cookie
  const all = [document.cookie, cookie, renamed]; // expect: no-document-cookie
  return [...all, window.document.cookie, document['cookie']]; // expect: no-document-cookie, no-document-cookie
}

// Allowed: something else with that name.
export const nameOf = (request: { cookie: string }) => [request.cookie, document.title];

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
