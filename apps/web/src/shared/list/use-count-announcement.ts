import { useAnnounce } from '@astryxdesign/core/hooks';
import { useEffect } from 'react';

/** Tells a screen reader what a filter found, such as `3 locations`. An empty text says nothing. */
export function useCountAnnouncement(message: string): void {
  const announce = useAnnounce({ hasReplace: true });
  useEffect(() => {
    if (message !== '') {
      announce(message);
    }
  }, [announce, message]);
}
