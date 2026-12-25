import { useAnnounce } from '@astryxdesign/core/hooks';
import { useEffect } from 'react';

/**
 * Tells screen readers about a state that is only visible, such as loading. A text that arrives together
 * with its live region is not read by most of them. Withdraws it when the state ends.
 */
export function useAnnouncedStatus(status: string | undefined) {
  const announce = useAnnounce({ hasReplace: true });
  useEffect(() => {
    if (!status) {
      return;
    }
    announce(status);
    return () => announce('');
  }, [announce, status]);
}
