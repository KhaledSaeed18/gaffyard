import { type RefObject, useEffect, useRef } from 'react';

/**
 * The menu that opened the dialog goes with its row, and the browser would start at the top again. So the
 * title gets the focus as soon as the row is gone, and keeps it when the row comes back (rule I5).
 * Returns what to call with the id when the row is about to go.
 */
export function useFocusAfterRemoval<Id extends string>(
  items: readonly { readonly id: Id }[] | undefined,
  title: RefObject<HTMLHeadingElement | null>,
): (id: Id) => void {
  const removed = useRef<Id>(null);
  useEffect(() => {
    if (removed.current && !items?.some(({ id }) => id === removed.current)) {
      removed.current = null;
      title.current?.focus();
    }
  }, [items, title]);
  return (id) => {
    removed.current = id;
  };
}
