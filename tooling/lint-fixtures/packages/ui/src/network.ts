export const calls = [
  fetch('/orders'), // expect: noRestrictedGlobals
  globalThis.fetch('/orders'), // expect: no-global-fetch
];
