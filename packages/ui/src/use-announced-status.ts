import { useAnnounce } from '@astryxdesign/core/hooks';
import { useEffect } from 'react';

/**
 * Tells screen readers about a state that is only visible, such as loading. A text that arrives together
 * with its live region is not read by most of them. Nothing is withdrawn when the state ends: all
 * components share one live region, so an empty message would also drop what the others say.
 */
export function useAnnouncedStatus(status: string | undefined) {
  const announce = useAnnounce({ hasReplace: true });
  useEffect(() => {
    if (status) {
      announce(status);
    }
  }, [announce, status]);
}
