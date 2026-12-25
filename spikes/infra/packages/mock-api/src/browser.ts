import { type SetupWorker, setupWorker } from 'msw/browser';
import { toMswHandlers } from './msw';
import { persistStore } from './persistence';
import { createRoutes } from './routes';
import { createStore, type Store } from './store';

interface Runtime {
  readonly store: Store;
  readonly worker: SetupWorker;
  started?: Promise<void>;
}

declare global {
  // Survives hot reloads, so a page never runs two workers or two stores.
  var __gaffyardMock: Runtime | undefined;
}

function getRuntime(): Runtime {
  globalThis.__gaffyardMock ??= { store: createStore(), worker: setupWorker() };
  return globalThis.__gaffyardMock;
}

/** Points the page's one worker at the current handler code; call again after a hot reload. */
export function installHandlers(): void {
  const { store, worker } = getRuntime();
  worker.resetHandlers(...toMswHandlers(createRoutes(store)));
}

/** Idempotent: MSW 3 throws when `worker.start()` runs twice. */
export function startMockApi(): Promise<void> {
  const runtime = getRuntime();
  runtime.started ??= persistStore(runtime.store).then(async () => {
    await runtime.worker.start({ onUnhandledFrame: 'bypass' });
  });
  return runtime.started;
}

export function resetMockApi(): void {
  getRuntime().store.reset();
}
