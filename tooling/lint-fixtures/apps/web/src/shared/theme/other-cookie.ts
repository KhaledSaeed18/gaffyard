// Only the file next to this one may write a cookie this way.
export const store = (mode: string) => {
  document.cookie = `other=${mode}`; // expect: noDocumentCookie
};

export function storeInCookieStore(value: string) {
  cookieStore.set('x', value); // expect: no-cookie-store
  window.cookieStore.set('x', value); // expect: no-cookie-store
  globalThis['cookieStore'].set('x', value); // expect: no-cookie-store
}
