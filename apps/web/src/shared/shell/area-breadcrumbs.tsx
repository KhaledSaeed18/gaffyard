'use client';

import { Link } from '@astryxdesign/core/Link';
import { HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { spacingVars } from '@astryxdesign/core/theme/tokens.stylex';
import { rtlStyles } from '@astryxdesign/core/utils';
import * as stylex from '@stylexjs/stylex';
import { usePagePath } from '@/shared/lib/use-page-path';
import { currentItem, type NavigationLink } from './areas';

interface AreaBreadcrumbsProps {
  /** For screen readers. */
  readonly label: string;
  readonly area: { readonly name: string; readonly href: string };
  readonly links: readonly NavigationLink[];
}

/**
 * The area and the section of the page, from the navigation. A page below a section says its name in
 * its own heading, because only the page knows it.
 *
 * It looks and reads like `Breadcrumbs` of Astryx, which loads the code of menus and popovers for every
 * trail, also for one of links (rule U10).
 */
export function AreaBreadcrumbs({ label, area, links }: AreaBreadcrumbsProps) {
  const page = usePagePath();
  const section = currentItem(links, page);
  const isHome = section !== undefined && section === links[0];
  return (
    <HStack as="nav" aria-label={label}>
      <HStack as="ol" gap={1} vAlign="center" wrap="wrap">
        <HStack as="li">
          <Crumb name={area.name} href={area.href} isCurrent={isHome} />
        </HStack>
        {section && !isHome && (
          <HStack as="li" gap={1} vAlign="center">
            <Text color="secondary" aria-hidden xstyle={[styles.separator, rtlStyles.mirror]}>
              /
            </Text>
            <Crumb name={section.label} href={section.href} isCurrent={section.page === page} />
          </HStack>
        )}
      </HStack>
    </HStack>
  );
}

interface CrumbProps {
  readonly name: string;
  readonly href: string;
  readonly isCurrent: boolean;
}

function Crumb({ name, href, isCurrent }: CrumbProps) {
  return isCurrent ? (
    <Text weight="semibold" aria-current="page">
      {name}
    </Text>
  ) : (
    <Link href={href} color="secondary" xstyle={styles.link}>
      {name}
    </Link>
  );
}

const styles = stylex.create({
  // A larger target than the text alone.
  link: { paddingBlock: spacingVars['--spacing-1'] },
  // An inline box cannot be mirrored.
  separator: { display: 'inline-block', userSelect: 'none' },
});
