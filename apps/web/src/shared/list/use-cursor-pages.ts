import type { DataTableProps } from '@gaffyard/ui/DataTable';
import { useEffect } from 'react';
import { isPageKnown, trailTo } from './trail';

interface CursorPagesOptions {
  readonly pageSize: number;
  /** Those of the rows on show. */
  readonly trail: readonly string[];
  readonly setTrail: (trail: string[] | null, options?: { readonly history: 'replace' }) => unknown;
  readonly answer:
    | {
        readonly items: readonly unknown[];
        readonly nextCursor: string | null;
        readonly total?: number | undefined;
      }
    | undefined;
  /** False while `answer` is still that of another page or of another search. */
  readonly isCurrent: boolean;
}

/**
 * The pages of a list whose position is a trail of cursors. The rows of the last page can go while
 * somebody looks at it, in this tab or elsewhere. An empty page is no place to be, so the visitor gets
 * the one before it, and so on up to the first.
 */
export function useCursorPages({
  pageSize,
  trail,
  setTrail,
  answer,
  isCurrent,
}: CursorPagesOptions): {
  /** The page is empty and the one before it is on its way. */
  readonly isBeyondEnd: boolean;
  readonly pagination: NonNullable<DataTableProps<never>['pagination']>;
} {
  const page = trail.length + 1;
  const nextCursor = answer?.nextCursor ?? null;
  const isBeyondEnd = isCurrent && page > 1 && answer?.items.length === 0;
  useEffect(() => {
    if (isBeyondEnd) {
      // One step back must not lead to the empty page again.
      setTrail(trail.slice(0, -1), { history: 'replace' });
    }
  }, [isBeyondEnd, setTrail, trail]);
  return {
    isBeyondEnd,
    pagination: {
      page,
      pageSize,
      hasMore: nextCursor !== null,
      totalItems: isPageKnown(trail) ? answer?.total : undefined,
      onPageChange: (next) => {
        if (next < page) {
          setTrail(trail.slice(0, -1));
        } else if (nextCursor !== null) {
          setTrail(trailTo(nextCursor, trail));
        }
      },
    },
  };
}
