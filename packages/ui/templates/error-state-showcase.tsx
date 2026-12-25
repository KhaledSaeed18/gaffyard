'use client';

import { VStack } from '@astryxdesign/core/Stack';
import { ErrorState } from '@gaffyard/ui/ErrorState';
import { useState } from 'react';

export default function ErrorStateShowcase() {
  const [isPending, setIsPending] = useState(false);
  return (
    <VStack gap={3}>
      <ErrorState
        title="Locations could not be loaded"
        description="Check your connection and try again."
        retry={{ label: 'Try again', onRetry: () => setIsPending(true), isPending }}
      />
      <ErrorState
        title="You cannot see these locations"
        description="Ask an administrator for access."
      />
    </VStack>
  );
}
