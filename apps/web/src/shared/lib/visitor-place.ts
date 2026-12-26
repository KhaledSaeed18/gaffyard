import { useCallback, useLayoutEffect, useRef } from 'react';

/** The path of the page on show, from the shell. */
let current: string | undefined;
/** The path of a page that was asked for and is not there yet. */
let next: string | undefined;
const listeners = new Set<() => void>();

const isLeaving = () => next !== undefined && next !== current;

/** For `instrumentation-client.ts` only: Next.js tells it about every navigation when it starts. */
export function navigationStarted(url: string): void {
  next = new URL(url, window.location.href).pathname;
  for (const listener of listeners) {
    listener();
  }
}

/** For the shell only: a navigation has come to its end. */
export function pageShown(path: string): void {
  current = path;
  next = undefined;
}

/**
 * - `here`: the page is shown, and no other one was asked for.
 * - `leaving`: the page is still shown, because the next one is loading. On a slow network that takes
 *   seconds.
 * - `gone`: another page is shown. Next.js keeps this one, hidden and with its state, and what it had
 *   started goes on.
 */
export type VisitorPlace = 'here' | 'leaving' | 'gone';

/**
 * Where the visitor is, for work that ends after a while, such as a request: only for one who is `here`
 * may it open another page or move the focus. Hiding a page runs the cleanup of its layout effects.
 */
export function useVisitorPlace(): () => VisitorPlace {
  const isShown = useRef(false);
  useLayoutEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);
  return useCallback(() => {
    if (!isShown.current) {
      return 'gone';
    }
    return isLeaving() ? 'leaving' : 'here';
  }, []);
}

/** Runs when the visitor asks for the page that is already shown, as with its link in the side bar. */
export function onSamePageAgain(listener: () => void): () => void {
  const check = () => {
    if (next === current) {
      listener();
    }
  };
  listeners.add(check);
  return () => {
    listeners.delete(check);
  };
}
