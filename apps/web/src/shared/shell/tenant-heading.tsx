import { Link } from '@astryxdesign/core/Link';
import { HStack } from '@astryxdesign/core/Stack';
import type { ComponentProps } from 'react';

interface TenantHeadingProps extends Pick<ComponentProps<typeof Link>, 'as'> {
  readonly name: string;
  readonly href: string;
}

/**
 * The name of the rental house in a top bar, as the link to its home page. Not Astryx's `TopNavHeading`,
 * which brings the scripts of a menu that no shell has to every page (DEC-52).
 */
export function TenantHeading({ name, ...link }: TenantHeadingProps) {
  return (
    <HStack paddingInline={2}>
      <Link {...link} type="large" weight="semibold" color="primary" maxLines={1}>
        {name}
      </Link>
    </HStack>
  );
}
