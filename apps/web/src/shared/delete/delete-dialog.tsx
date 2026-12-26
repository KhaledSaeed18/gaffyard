'use client';

import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { useToast } from '@astryxdesign/core/Toast';
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { ApiError } from '@/shared/api/api-error';
import { useErrorText } from '@/shared/api/use-error-text';
import { useVisitorPlace } from '@/shared/lib/visitor-place';

/** What the page gives, whatever kind of record it is. `record`, `isOpen` and `onClose` come from `useDeleteDialog`. */
export interface DeleteDialogProps<Row extends { readonly id: string }> {
  readonly record: Row;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /**
   * Closes at once, because the list behind it shows the result before the API has answered. Without
   * this, the dialog waits for the answer.
   */
  readonly isOptimistic?: boolean;
  /** The row is about to go, and with it the button that has the focus. */
  readonly onOptimisticRemoval?: (id: Row['id']) => void;
  /**
   * Opens the next page. The dialog stays busy until that is there. Not called when the visitor has asked
   * for another one before the answer came.
   */
  readonly onDeleted?: () => void;
}

interface DeleteTexts {
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
  readonly cancel: string;
  readonly done: string;
  readonly failed: (reason: string) => string;
}

interface OwnProps<Row> {
  /** `mutateAsync` of the mutation, which fails with an `ApiError`. */
  readonly remove: (record: Row) => Promise<unknown>;
  readonly texts: DeleteTexts;
}

/** Asks, deletes, and says how it went. A feature wraps it with its mutation and its texts. */
export function DeleteDialog<Row extends { readonly id: string }>({
  record,
  isOpen,
  onClose,
  isOptimistic = false,
  onOptimisticRemoval,
  onDeleted,
  remove,
  texts,
}: DeleteDialogProps<Row> & OwnProps<Row>) {
  const errorText = useErrorText();
  const showToast = useToast();
  const placeOf = useVisitorPlace();
  const [isPending, setIsPending] = useState(false);
  /** Not a state: a second press can come before React has drawn the first one. */
  const running = useRef(new Set<string>());
  const isWaitingForPage = useRef(false);

  const end = () => {
    setIsPending(false);
    onClose();
  };
  const endWhenLeft = useEffectEvent(() => {
    if (isWaitingForPage.current) {
      isWaitingForPage.current = false;
      end();
    }
  });
  useLayoutEffect(() => () => endWhenLeft(), []);

  const confirm = async () => {
    const { id } = record;
    if (running.current.has(id)) {
      return;
    }
    running.current.add(id);
    if (isOptimistic) {
      onClose();
      onOptimisticRemoval?.(id);
    } else {
      setIsPending(true);
    }
    try {
      // Not the callbacks of `mutate`: they run for the last call only, and several can be on their way.
      await remove(record);
      showToast({ body: texts.done });
      const place = placeOf();
      // The record is gone, and its page is still there. A second press would find nothing to delete.
      isWaitingForPage.current = onDeleted !== undefined && place !== 'gone';
      if (place === 'here') {
        onDeleted?.();
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }
      showToast({ type: 'error', body: texts.failed(errorText(error)) });
    } finally {
      running.current.delete(id);
      // An optimistic one is closed, or open again for another record.
      if (!isOptimistic && !isWaitingForPage.current) {
        end();
      }
    }
  };

  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={(next) => {
        // What is on its way cannot be taken back, so the dialog stays until it is over.
        if (!next && !isPending) {
          onClose();
        }
      }}
      title={texts.title}
      description={texts.description}
      cancelLabel={texts.cancel}
      actionLabel={texts.confirm}
      isActionLoading={isPending}
      onAction={confirm}
    />
  );
}
