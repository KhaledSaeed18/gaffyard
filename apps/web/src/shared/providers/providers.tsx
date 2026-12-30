'use client';

import { LinkProvider } from '@astryxdesign/core/Link';
import { type DefinedTheme, Theme } from '@astryxdesign/core/theme';
import NextLink from 'next/link';
import { type ReactNode, useLayoutEffect } from 'react';
import { restoreMode } from '@/shared/theme/use-color-mode';

interface ProvidersProps {
  /** The tenant's theme, from `tenantTheme`. */
  readonly theme: DefinedTheme;
  readonly children: ReactNode;
}

export function Providers({ theme, children }: ProvidersProps) {
  // Runs after the effects of `Theme`, which is below.
  useLayoutEffect(restoreMode, []);
  return (
    // Always "system", which follows the `color-scheme` of `<html>`: a mode that changes here would
    // render every page again (DEC-20).
    <Theme theme={theme} mode="system">
      <LinkProvider component={NextLink}>{children}</LinkProvider>
    </Theme>
  );
}
