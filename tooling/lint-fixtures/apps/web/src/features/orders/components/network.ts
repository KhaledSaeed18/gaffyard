export const calls = [
  fetch('/orders'), // expect: noRestrictedGlobals
  new XMLHttpRequest(), // expect: noRestrictedGlobals
  globalThis.fetch('/orders'), // expect: no-global-fetch
  window.fetch('/orders'), // expect: no-global-fetch
  self['fetch']('/orders'), // expect: no-global-fetch
  globalThis?.fetch?.('/orders'), // expect: no-global-fetch
  window?.['fetch']('/orders'), // expect: no-global-fetch
  global.fetch('/orders'), // expect: no-global-fetch
  new window.XMLHttpRequest(), // expect: no-global-fetch
];

export function aliases() {
  const { fetch: request } = globalThis; // expect: no-global-fetch
  const { fetch } = window; // expect: no-global-fetch
  const { XMLHttpRequest: Xhr } = self; // expect: no-global-fetch
  const { fetch: load } = global; // expect: no-global-fetch
  return [request, fetch, Xhr, load];
}
