import { Button } from '@astryxdesign/core'; // expect: noRestrictedImports

// Allowed: this is the one `fetch` wrapper.
export const apiClient = () => [Button, fetch('/orders'), globalThis.fetch('/orders')];
export const cookie = () => cookieStore.get('x'); // expect: noRestrictedGlobals
export const amount = new Intl.NumberFormat('en'); // expect: noRestrictedGlobals
