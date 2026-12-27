'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect } from 'react';
import { focusTitle } from '@/shared/lib/title-focus';
import { usePagePath } from '@/shared/lib/use-page-path';
import { pageShown } from '@/shared/lib/visitor-place';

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
  const path = usePathname();
  useLayoutEffect(() => pageShown(path), [path]);
  useEffect(() => {
    // Next.js keeps earlier shells in the document, and they see the new address as well.
    if (shown === address) {
      return;
    }
    const isFirstPage = shown === undefined;
    shown = address;
    if (isFirstPage) {
      return;
    }
    // Behind the drawer of the navigation nothing can take the focus. When it has closed, Astryx gives
    // the focus to the button that opened it, and the event comes after that.
    const drawer = document.querySelector('dialog:modal');
    if (drawer) {
      drawer.addEventListener('close', () => shown === address && focusTitle(), { once: true });
    } else {
      focusTitle();
    }
  }, [address]);
  return null;
}
