'use client';

import NextLink from 'next/link';
import { type ComponentProps, useState } from 'react';

type LinkProps = ComponentProps<typeof NextLink>;

/**
 * For the `as` of a link that leaves the shell, to another area or another language. Next.js loads the
 * target of a visible link ahead of time. Here that would be a second shell or a second theme on every
 * page, for a link that few visitors follow, so it is loaded when they do (DEC-54).
 */
export function LinkOnDemand(props: LinkProps) {
  return <NextLink {...props} prefetch={false} />;
}

/**
 * For the `as` of a link in the navigation of an area. All of them are in view on every page, and the
 * page behind one can bring the code for data. So its target is loaded when the pointer or the focus
 * comes to the link, and is often there before the click (DEC-54).
 */
export function LinkOnIntent({ onPointerEnter, onFocus, ...props }: LinkProps) {
  const [isLikely, setIsLikely] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={isLikely ? null : false}
      onPointerEnter={(event) => {
        setIsLikely(true);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        setIsLikely(true);
        onFocus?.(event);
      }}
    />
  );
}
