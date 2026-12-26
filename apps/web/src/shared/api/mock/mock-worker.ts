import { apiPrefix } from '@gaffyard/contracts/endpoint';
import { type MockBehaviour, mockBehaviourSchema } from '@gaffyard/mock-api/behaviour';
import { createMockApi } from '@gaffyard/mock-api/mock-api';
import { createSeed } from '@gaffyard/mock-api/seed';
import { setupWorker } from 'msw/browser';
import { http } from 'msw/http';
import { demoPermissions } from './demo-permissions';
import { openIndexedDbStore } from './indexed-db-store';
import type { MockTenant } from './mock-tenant';

/** Where a test or a developer writes a `MockBehaviour` as JSON. It holds for one tab. */
const behaviourKey = 'gy-mock-behaviour';

const startTimeoutMs = 15_000;

/**
 * The mock API behind the service worker of MSW, the default host (DEC-23). It answers in the page that
 * asks, from a database that all tabs of the browser share.
 *
 * It can be called again after a failure: MSW has one connection to the worker, and a new `setupWorker`
 * takes it over, so no request is handled twice.
 */
export async function startMockWorker(tenant: MockTenant) {
  // MSW would replace `fetch` instead, which is another host.
  if (!('serviceWorker' in navigator)) {
    throw new Error('This browser gives the page no service workers');
  }
  const store = await inTime(openIndexedDbStore(`gy-mock-${tenant.slug}`, createSeed(tenant)));
  const api = createMockApi({
    tenant,
    store,
    permissions: () => demoPermissions,
    behaviour: readBehaviour,
  });
  const handler = http.all(`${location.origin}${apiPrefix}/*`, ({ request }) => api(request));
  const worker = setupWorker(handler);
  try {
    await inTime(
      worker.start({
        serviceWorker: { url: '/mockServiceWorker.js' },
        onUnhandledFrame: 'bypass',
        quiet: true,
      }),
    );
  } catch (error) {
    // MSW has replaced `WebSocket` by now and refuses to do it twice, so the next try would fail too.
    // Not awaited: it waits for an answer of the worker that did not start.
    worker.stop();
    throw error;
  }
  return { reset: store.reset };
}

/** MSW waits for its worker without an end, for example when a browser keeps it from starting. */
function inTime<Value>(promise: Promise<Value>): Promise<Value> {
  const { promise: timeout, reject } = Promise.withResolvers<never>();
  const timer = setTimeout(
    () => reject(new Error('The mock API did not start in time')),
    startTimeoutMs,
  );
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function readBehaviour(): MockBehaviour {
  return mockBehaviourSchema.parse(JSON.parse(storedBehaviour() ?? '{}'));
}

/** A browser can refuse the storage of the tab. Nobody has written anything there then. */
function storedBehaviour(): string | null {
  try {
    return sessionStorage.getItem(behaviourKey);
  } catch {
    return null;
  }
}
