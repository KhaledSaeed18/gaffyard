'use client';

import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';

/** The bundler leaves out an import that nothing uses, so something has to take them. */
const start = (..._modules: readonly unknown[]) => null;

/**
 * Draws nothing. It stands before the breadcrumbs, so that the code of the side bar starts there, in a
 * short task of its own, and not in the long one in which React takes over the side bar (DEC-52).
 */
export function StartSideBar() {
  return start(SideNav, SideNavHeading, SideNavItem, SideNavSection);
}
