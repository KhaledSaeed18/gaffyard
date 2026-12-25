'use client';

import { Button } from '@astryxdesign/core/Button';
import { useQueryClient } from '@tanstack/react-query';
import { loadMockApi, usesWorker } from './mock-api';

/** Rendered only when the mock API runs in the browser. */
export function ResetMockButton() {
  const queryClient = useQueryClient();
  if (!usesWorker) return null;
  return (
    <Button
      label="Reset demo data"
      variant="ghost"
      onClick={async () => {
        (await loadMockApi())?.mockApi.reset();
        await queryClient.invalidateQueries();
      }}
    />
  );
}
