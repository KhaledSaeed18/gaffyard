import { type FocusEvent, useLayoutEffect, useRef } from 'react';

/**
 * Keeps the focus inside an element whose content is replaced. Without it, the focus falls to the body
 * when the focused control goes away, and the next Tab starts at the top of the page. The browser tells
 * React nothing about that, so it is checked after each render.
 */
export function useKeptFocus() {
  const ref = useRef<HTMLElement>(null);
  const hasFocus = useRef(false);
  useLayoutEffect(() => {
    if (hasFocus.current && document.activeElement === document.body) {
      ref.current?.focus();
    }
  });
  return {
    ref,
    tabIndex: -1,
    onFocus: () => {
      hasFocus.current = true;
    },
    onBlur: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
      hasFocus.current = currentTarget.contains(relatedTarget);
    },
  };
}
