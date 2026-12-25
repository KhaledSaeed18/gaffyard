import { apiClient } from '@/shared/api/api-client';

export const ordersQuery = () => [
  apiClient,
  fetch('/orders'), // expect: noRestrictedGlobals
  globalThis.fetch('/orders'), // expect: no-global-fetch
];
export const total = new Intl.NumberFormat('en'); // expect: noRestrictedGlobals
