// Allowed: the API client and `fetch` belong here.
import { apiClient } from '@/shared/api/api-client';

export const ordersQuery = () => [apiClient, fetch('/orders'), globalThis.fetch('/orders')];
export const total = new Intl.NumberFormat('en'); // expect: noRestrictedGlobals
