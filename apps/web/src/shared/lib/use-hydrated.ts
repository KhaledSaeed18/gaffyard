import { useSyncExternalStore } from 'react';

const neverChanges = () => () => undefined;

/** False in the HTML of the server and until React has started on it. A page that opens later starts with true. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}
