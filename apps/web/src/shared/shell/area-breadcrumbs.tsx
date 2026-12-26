'use client';

import { BreadcrumbItem, Breadcrumbs } from '@astryxdesign/core/Breadcrumbs';
import { usePagePath } from '@/shared/lib/use-page-path';
import { currentItem, type NavigationLink } from './areas';

interface AreaBreadcrumbsProps {
  readonly area: { readonly name: string; readonly href: string };
  readonly links: readonly NavigationLink[];
}

/**
 * The area and the section of the page, from the navigation. A page below a section says its name in
 * its own heading, because only the page knows it.
 */
export function AreaBreadcrumbs({ area, links }: AreaBreadcrumbsProps) {
  const page = usePagePath();
  const section = currentItem(links, page);
  if (section && section === links[0]) {
    return (
      <Breadcrumbs>
        <BreadcrumbItem isCurrent>{area.name}</BreadcrumbItem>
      </Breadcrumbs>
    );
  }
  return (
    <Breadcrumbs>
      {/* On an unknown page it is the only item, which would be marked as this page. */}
      <BreadcrumbItem href={area.href} isCurrent={false}>
        {area.name}
      </BreadcrumbItem>
      {section && (
        <BreadcrumbItem href={section.href} isCurrent={section.page === page}>
          {section.label}
        </BreadcrumbItem>
      )}
    </Breadcrumbs>
  );
}
