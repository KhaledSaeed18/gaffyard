'use client';

import { TopNavItem } from '@astryxdesign/core/TopNav';
import { LinkOnDemand } from '@/shared/lib/link-on-demand';
import { usePagePath } from '@/shared/lib/use-page-path';
import { currentItem, type NavigationLink } from './areas';

interface LinksProps {
  readonly links: readonly NavigationLink[];
}

/** The items of a top bar, with the one of the page marked. On an unknown page there is none to mark. */
export function TopNavLinks({ links }: LinksProps) {
  const current = currentItem(links, usePagePath());
  return links.map(({ page, href, label, leavesArea }) => (
    <TopNavItem
      key={page}
      label={label}
      href={href}
      isSelected={page === current?.page}
      {...(leavesArea ? { as: LinkOnDemand } : {})}
    />
  ));
}
