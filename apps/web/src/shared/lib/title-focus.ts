import { useEffect, useRef } from 'react';

/** Waits for the title of a page that is still loading. */
let waiting: MutationObserver | undefined;

/** Next.js keeps earlier pages in the document, hidden. Each has its own title, and some their own shell. */
const visible = (elements: Iterable<HTMLElement>) =>
  [...elements].find((element) => element.checkVisibility());

/**
 * Gives the title of the page the focus, so that a keyboard and a screen reader go on from there (rule
 * I5). The title of a record comes with its data. Until then the main region has the focus, and the
 * title gets it only if the visitor has not gone on in the meantime.
 */
export function focusTitle(): void {
  waiting?.disconnect();
  const main = visible(document.querySelectorAll<HTMLElement>('[role="main"]')) ?? document.body;
  const focusHeading = () => {
    const heading = visible(main.querySelectorAll('h1'));
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
    return heading !== undefined;
  };
  if (focusHeading()) {
    return;
  }
  main.focus({ preventScroll: true });
  waiting = new MutationObserver((_changes, observer) => {
    if (document.activeElement !== main || focusHeading()) {
      observer.disconnect();
    }
  });
  waiting.observe(main, { childList: true, subtree: true });
}

/**
 * For a button that goes away when it is pressed or when it has worked, such as "Try again": without
 * this the focus is lost with it. Returns what the button has to call. A visitor who has gone on to
 * something else stays there.
 */
export function useFocusAfterRetry(hasFailed: boolean): () => void {
  const hasRetried = useRef(false);
  const before = useRef(hasFailed);
  useEffect(() => {
    if (before.current === hasFailed) {
      return;
    }
    before.current = hasFailed;
    if (hasRetried.current && document.activeElement === document.body) {
      focusTitle();
    }
    if (hasFailed) {
      hasRetried.current = false;
    }
  }, [hasFailed]);
  return () => {
    hasRetried.current = true;
  };
}

/**
 * For a page that takes away what it showed and has another title in its place, such as "not found" for a
 * record that was deleted in the meantime. The focus is lost with the old title. A visitor who is
 * somewhere else on the page stays there.
 */
export function useFocusAfterReplacement(isReplaced: boolean): void {
  useEffect(() => {
    if (isReplaced && document.activeElement === document.body) {
      focusTitle();
    }
  }, [isReplaced]);
}
