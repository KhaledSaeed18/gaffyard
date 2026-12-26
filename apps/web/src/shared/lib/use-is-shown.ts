import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Next.js keeps a page that was left, hidden and with its state, and what it had started goes on. Such
 * work asks this at its end: only a page that is still shown may open another one or move the focus.
 * Hiding a page runs the cleanup of its layout effects.
 */
export function useIsShown(): () => boolean {
  const isShown = useRef(false);
  useLayoutEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);
  return useCallback(() => isShown.current, []);
}
