import { useEffect, useRef } from 'react';

/** Whether the page was opened by its address. The browser then starts at the top by itself. */
let isFirstPage = true;

/**
 * For the `ref` of `PageHeader`. After a link inside the app the title gets the focus, so that a keyboard
 * and a screen reader go on from the new page (rule I5). A page also gives it the focus itself, when the
 * element that had it is gone.
 */
export function useTitleFocus() {
  const title = useRef<HTMLHeadingElement>(null);
  const isNew = useRef(true);
  useEffect(() => {
    // React Strict Mode runs an effect twice.
    if (!isNew.current) {
      return;
    }
    isNew.current = false;
    if (isFirstPage) {
      isFirstPage = false;
    } else {
      title.current?.focus();
    }
  }, []);
  return title;
}
