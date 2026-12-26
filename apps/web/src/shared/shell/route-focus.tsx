'use client';

import { useEffect } from 'react';
import { usePagePath } from '@/shared/lib/use-page-path';

/**
 * The page that was shown last. Not in the component, because a change of the area or the language
 * replaces the whole layout, and because Strict Mode runs an effect twice.
 */
let shown: string | undefined;

/**
 * After a navigation, moves the focus to the heading of the new page (rule I5). Without this it stays on
 * a link of the navigation, or is lost with it. Not on the first page, where a browser starts at the
 * top, and not after a change of the query, such as a filter, where the reader stays in place.
 */
export function RouteFocus({ locale }: { readonly locale: string }) {
  const address = `${locale} ${usePagePath()}`;
  useEffect(() => {
    // Next.js keeps earlier pages in the document, hidden, and their shells see the new address as well.
    const main = [...document.querySelectorAll<HTMLElement>('[role="main"]')].find((element) =>
      element.checkVisibility(),
    );
    if (!main || shown === address) {
      return;
    }
    const isFirstPage = shown === undefined;
    shown = address;
    if (!isFirstPage) {
      const heading = main.querySelector('h1');
      heading?.setAttribute('tabindex', '-1');
      (heading ?? main).focus({ preventScroll: true });
    }
  }, [address]);
  return null;
}
