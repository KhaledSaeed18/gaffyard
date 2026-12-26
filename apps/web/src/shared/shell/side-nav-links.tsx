'use client';

import { SideNavItem } from '@astryxdesign/core/SideNav';
import { LinkOnDemand, LinkOnIntent } from '@/shared/lib/link-on-demand';
import { usePagePath } from '@/shared/lib/use-page-path';
import { currentItem, type NavigationLink } from './areas';

interface LinksProps {
  readonly links: readonly NavigationLink[];
}

/** The items of a side bar, with the one of the page marked. On an unknown page there is none to mark. */
export function SideNavLinks({ links }: LinksProps) {
  const current = currentItem(links, usePagePath());
  return links.map(({ page, href, label, leavesArea }) => (
    <SideNavItem
      key={page}
      label={label}
      href={href}
      isSelected={page === current?.page}
      as={leavesArea ? LinkOnDemand : LinkOnIntent}
    />
  ));
}
