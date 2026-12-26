import { navigationStarted } from '@/shared/lib/visitor-place';

/** Next.js calls this for each link, `router.push` and `router.replace`, and for Back and Forward. */
export function onRouterTransitionStart(url: string): void {
  navigationStarted(url);
}
