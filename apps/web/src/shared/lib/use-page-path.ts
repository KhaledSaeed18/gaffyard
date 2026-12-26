import { useParams, usePathname } from 'next/navigation';
import { pagePathOf } from './routes';

/**
 * The page without its locale, such as `/ops`, the same on the server and in the browser.
 *
 * Without a `<Suspense>` of its own: on a page of this size React sends what is in one after the rest,
 * so the navigation would first be painted without its marked item. Therefore a page with a param that
 * the build does not know, such as `[id]`, needs `export const instant = false` (DEC-53).
 */
export function usePagePath(): string {
  const { tenant, locale } = useParams<{ tenant: string; locale: string }>();
  return pagePathOf(usePathname(), tenant, locale);
}
