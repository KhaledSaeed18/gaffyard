import 'server-only';
import type { Tenant } from '@gaffyard/contracts/tenant';
import { createMockApi, type MockApi } from '@gaffyard/mock-api/mock-api';
import { problemResponse } from '@gaffyard/mock-api/problem-response';
import { createSeed } from '@gaffyard/mock-api/seed';
import { createMemoryStore } from '@gaffyard/mock-api/store';
import { serverEnv } from '@/env.server';
import { tenantForHost } from '@/shared/tenant/tenants.server';
import { demoPermissions } from './demo-permissions';

const apiByTenant = new Map<Tenant['id'], MockApi>();

/** Far more than a record needs. All of a body is in memory while it is read. */
const maxBodyBytes = 100_000;

let hasWarned = false;

/**
 * The mock API on the server, for builds that select this host (DEC-23). All visitors share the data of
 * a tenant, and a restart brings the seed back. There is no session yet, so the tenant is that of the
 * host and anyone can write: this host is for checks, not for a public demo. `env.schema.ts` refuses it
 * on Vercel.
 */
export async function answerOnServer(request: Request): Promise<Response> {
  if (!hasWarned) {
    hasWarned = true;
    console.warn('The mock API runs on this server: no session, and writable by anyone (DEC-43).');
  }
  const limited = await withLimitedBody(request);
  if (!limited) {
    return problemResponse('invalid_request');
  }
  const tenant = tenantForHost(request.headers.get('host'), serverEnv.DEFAULT_TENANT);
  let api = apiByTenant.get(tenant.id);
  if (!api) {
    const store = createMemoryStore(createSeed(tenant));
    api = createMockApi({ tenant, store, permissions: () => demoPermissions });
    apiByTenant.set(tenant.id, api);
  }
  return api(limited);
}

/** Null when the body is too long. It is counted, because a client need not say its length. */
async function withLimitedBody(request: Request): Promise<Request | null> {
  if (!request.body) {
    return request;
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    bytes += next.value.byteLength;
    if (bytes > maxBodyBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(next.value);
  }
  const { method, headers, url } = request;
  return new Request(url, { method, headers, body: new Blob(chunks) });
}
