// Allowed: the shared formatters live here.
export const number = new Intl.NumberFormat('en');
export const date = (value: Date) => value.toLocaleDateString('en');
export const load = () => fetch('/messages'); // expect: noRestrictedGlobals
export const cookie = () => cookieStore.get('x'); // expect: noRestrictedGlobals
