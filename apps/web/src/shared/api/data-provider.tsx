'use client';

import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { QueryClientProvider } from '@tanstack/react-query';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { type ReactNode, useEffect, useState } from 'react';
import { useFocusAfterRetry } from '@/shared/lib/title-focus';
import { startMockApi } from './mock/mock-host';
import type { MockTenant } from './mock/mock-tenant';
import { getQueryClient } from './query-client';

interface DataProviderProps {
  readonly tenant: MockTenant;
  /** For when the mock API does not start. The provider is above the messages of a feature. */
  readonly startFailure: {
    readonly title: string;
    readonly description: string;
    readonly retryLabel: string;
  };
  readonly children: ReactNode;
}

/**
 * What a page with data from the API needs: the query client, the state in the URL, and the mock API.
 * It is in the layout of the pages with data only, because it would add its scripts to every page below
 * the layout it is in (DEC-45).
 *
 * The page shows its loading state while the mock API starts. When that fails there is no data at all,
 * so an error takes the place of the page, with a way to try again.
 */
export function DataProvider({ tenant, startFailure, children }: DataProviderProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const onRetry = useFocusAfterRetry(hasFailed);
  const { id, slug, defaultLocale } = tenant;

  useEffect(() => {
    if (!hasFailed) {
      startMockApi({ id, slug, defaultLocale }).catch((error) => {
        console.error('The mock API did not start.', error);
        setHasFailed(true);
      });
    }
  }, [hasFailed, id, slug, defaultLocale]);

  if (hasFailed) {
    const { title, description, retryLabel } = startFailure;
    return (
      <EmptyState
        title={title}
        description={description}
        headingLevel={1}
        actions={
          <Button
            label={retryLabel}
            variant="primary"
            onClick={() => {
              onRetry();
              setHasFailed(false);
            }}
          />
        }
      />
    );
  }
  return (
    <QueryClientProvider client={getQueryClient()}>
      <NuqsAdapter>{children}</NuqsAdapter>
    </QueryClientProvider>
  );
}
