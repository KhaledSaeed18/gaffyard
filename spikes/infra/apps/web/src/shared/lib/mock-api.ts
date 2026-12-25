import type * as BrowserMock from './mock-browser';

export const usesWorker = process.env.NEXT_PUBLIC_API_HOST === 'msw';

/**
 * Loads the browser mock. The `typeof window` test must stay in front of the `import()`:
 * it lets the bundler drop the import from the server graph, where `msw/browser` does not resolve.
 */
export async function loadMockApi(): Promise<typeof BrowserMock | undefined> {
  if (usesWorker && typeof window !== 'undefined') return import('./mock-browser');
  return undefined;
}

let ready: Promise<void> | undefined;

/** Resolves once requests are intercepted; resolves at once when the mock does not run in the browser. */
export function mockApiReady(): Promise<void> {
  ready ??= loadMockApi().then((mock) => mock?.mockApi.start());
  return ready;
}
