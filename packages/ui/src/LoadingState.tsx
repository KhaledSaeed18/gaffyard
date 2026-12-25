'use client';

import { Skeleton } from '@astryxdesign/core/Skeleton';
import { VStack } from '@astryxdesign/core/Stack';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import type { ReactNode } from 'react';
import { useAnnouncedStatus } from './use-announced-status';

export interface LoadingStateProps {
  /** What is loading, for screen readers: `Loading locations`. */
  label: string;
  /** Skeletons in the shape of the content. Three lines of text when left out. */
  children?: ReactNode;
}

/** Stands in for a region while its first content loads. */
export function LoadingState({ label, children }: LoadingStateProps) {
  useAnnouncedStatus(label);
  return (
    <VStack gap={3} aria-busy>
      <VisuallyHidden>{label}</VisuallyHidden>
      {children ?? (
        <>
          <Skeleton height="1lh" width="40%" index={0} />
          <Skeleton height="1lh" index={1} />
          <Skeleton height="1lh" width="80%" index={2} />
        </>
      )}
    </VStack>
  );
}
