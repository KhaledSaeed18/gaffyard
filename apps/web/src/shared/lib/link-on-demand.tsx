'use client';

import NextLink from 'next/link';
import type { ComponentProps } from 'react';

/**
 * For the `as` of a link that leaves the shell, to another area or another language. Next.js loads the
 * target of a visible link ahead of time. Here that would be a second shell or a second theme on every
 * page, for a link that few visitors follow, so it is loaded when they do (DEC-54).
 */
export function LinkOnDemand(props: ComponentProps<typeof NextLink>) {
  return <NextLink {...props} prefetch={false} />;
}
