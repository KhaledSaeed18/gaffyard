'use client';

import { LinkProvider } from '@astryxdesign/core/Link';
import { type DefinedTheme, Theme } from '@astryxdesign/core/theme';
import { neutralIconRegistry } from '@astryxdesign/theme-neutral';
import type { ColorMode } from '@gaffyard/contracts/tenant';
import NextLink from 'next/link';
import type { ReactNode } from 'react';
import { ColorModeProvider, useColorMode } from '@/shared/theme/color-mode-provider';

interface ProvidersProps {
  /** The tenant's theme, from `tenantTheme`. */
  readonly theme: DefinedTheme;
  readonly defaultMode: ColorMode;
  readonly children: ReactNode;
}

export function Providers({ theme, defaultMode, children }: ProvidersProps) {
  return (
    <ColorModeProvider defaultMode={defaultMode}>
      <TenantTheme theme={theme}>
        <LinkProvider component={NextLink}>{children}</LinkProvider>
      </TenantTheme>
    </ColorModeProvider>
  );
}

function TenantTheme({ theme, children }: Pick<ProvidersProps, 'theme' | 'children'>) {
  const { mode } = useColorMode();
  return (
    // All stock themes have the icons of neutral; a unit test notices when one no longer does.
    <Theme theme={{ ...theme, icons: neutralIconRegistry }} mode={mode}>
      {children}
    </Theme>
  );
}
