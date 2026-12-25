'use client';

import { Theme } from '@astryxdesign/core/theme';
import { QueryClientProvider } from '@tanstack/react-query';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import type { ReactNode } from 'react';
import { defaultThemeSlug, themes } from '@/astryx-themes';
import { getQueryClient } from '@/shared/api/query-client';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <NuqsAdapter>
        <QueryClientProvider client={getQueryClient()}>{children}</QueryClientProvider>
      </NuqsAdapter>
    </Theme>
  );
}
