import { type PagePath, routes } from '@/shared/lib/routes';

/** The four applications of a rental house (doc 03, section 2). */
export type Area = 'storefront' | 'account' | 'ops' | 'admin';

/** `id` is the key of the text in the `navigation` messages. */
interface NavigationItem {
  readonly id: string;
  readonly page: PagePath;
}

/**
 * The navigation of each area, and the only place that defines it. It lists what exists: a page is
 * added here together with its `page.tsx`, and until then nothing on the site mentions it (DEC-53). The
 * first item is the home page of the area.
 */
export const navigation = {
  storefront: [{ id: 'home', page: routes.home }],
  account: [{ id: 'overview', page: routes.account }],
  ops: [{ id: 'overview', page: routes.ops }],
  admin: [
    { id: 'overview', page: routes.admin },
    { id: 'locations', page: routes.locations },
  ],
} as const satisfies Record<Area, readonly NavigationItem[]>;

/** The links from one area to others. The storefront names no staff area. */
export const otherAreas = {
  storefront: [{ id: 'account', page: routes.account }],
  account: [{ id: 'storefront', page: routes.home }],
  ops: [
    { id: 'admin', page: routes.admin },
    { id: 'storefront', page: routes.home },
  ],
  admin: [
    { id: 'ops', page: routes.ops },
    { id: 'storefront', page: routes.home },
  ],
} as const satisfies Record<Area, readonly NavigationItem[]>;

/** An item as client components get it: with its text and its public path. */
export interface NavigationLink {
  readonly page: PagePath;
  readonly href: string;
  readonly label: string;
  /** Whether it leads to a page with another shell. */
  readonly leavesArea: boolean;
}

/** The area of a page, also of an unknown one, by the first segment of its path. */
export function areaOf(page: string): Area {
  const area = page.split('/')[1] ?? '';
  return area === 'account' || area === 'ops' || area === 'admin' ? area : 'storefront';
}

/**
 * The item that a page belongs to: its own, or the closest one above it, so "Orders" stays marked on
 * the page of one order. The home page of an area is above all of its pages and marks only itself.
 */
export function currentItem<Item extends { readonly page: string }>(
  [home, ...others]: readonly Item[],
  page: string,
): Item | undefined {
  if (home?.page === page) {
    return home;
  }
  return others
    .filter((item) => page === item.page || page.startsWith(`${item.page}/`))
    .toSorted((a, b) => b.page.length - a.page.length)[0];
}
