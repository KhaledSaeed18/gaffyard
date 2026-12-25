import type axe from 'axe-core';

declare global {
  interface Window {
    /** Added to the page by the accessibility tests. */
    axe: typeof axe;
  }
}
