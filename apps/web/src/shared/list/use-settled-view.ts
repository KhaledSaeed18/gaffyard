'use client';

import { useEffect, useState } from 'react';

const typingPauseMs = 300;

/**
 * The view of a list to ask the API for. While somebody types into the search it stays the one before,
 * as a whole: a new search goes to the first page, and the first page of the old search is a list that
 * nobody asked for. Any other change counts at once.
 *
 * `view` must be the same object as long as nothing in it has changed, as that of `useUrlState` is. The
 * search that comes with the address is not typed, so it counts at once.
 */
export function useSettledView<View extends { readonly search: string }>(
  view: View,
  isKnown: boolean,
) {
  const [settled, setSettled] = useState(isKnown ? view : null);
  const isSettling = settled !== null && view.search !== settled.search;
  if (isKnown && !isSettling && settled !== view) {
    setSettled(view);
  }
  useEffect(() => {
    if (isSettling) {
      const timer = setTimeout(() => setSettled(view), typingPauseMs);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [view, isSettling]);
  return { view: isSettling ? settled : view, isSettling };
}
