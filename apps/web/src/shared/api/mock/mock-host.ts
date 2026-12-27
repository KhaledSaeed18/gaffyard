import { ApiError } from '../api-error';
import type { MockTenant } from './mock-tenant';

interface MockWorker {
  /** Puts the demo data back as it was at the start. */
  readonly reset: () => Promise<void>;
}

/** Fixed in the build (DEC-23). In a build with the route handler, nothing of the worker is left. */
export const isMockApiInBrowser = process.env.NEXT_PUBLIC_MOCK_API_HOST !== 'route-handler';

const running = Promise.withResolvers<MockWorker>();
let start: Promise<void> | undefined;
/** Another tab has replaced the database, because it has another version of the app. */
let isOutdated = false;

/**
 * Starts the mock API in this page once, however often it is called: React Strict Mode does it twice.
 * After a failure the next call tries again.
 */
export function startMockApi(tenant: MockTenant): Promise<void> {
  start ??= launch(tenant).catch((error) => {
    start = undefined;
    throw error;
  });
  return start;
}

async function launch(tenant: MockTenant): Promise<void> {
  // The bundler leaves out the import only when both conditions are written here. `msw/browser` has no
  // code for the server, so its build would fail (DEC-23).
  if (process.env.NEXT_PUBLIC_MOCK_API_HOST !== 'route-handler' && typeof window !== 'undefined') {
    const { startMockWorker } = await import('./mock-worker');
    const onReplaced = () => {
      isOutdated = true;
    };
    running.resolve(await startMockWorker(tenant, onReplaced));
  }
}

/**
 * Requests wait for this, so none gets past the worker to the server. The UI does not wait. Fails when
 * nothing but a reload helps.
 */
export async function mockApiReady(): Promise<void> {
  if (isMockApiInBrowser) {
    await running.promise;
    if (isOutdated) {
      throw new ApiError('page_outdated');
    }
  }
}

export async function resetMockApi(): Promise<void> {
  await mockApiReady();
  const { reset } = await running.promise;
  await reset();
}
