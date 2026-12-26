'use client';

import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { useToast } from '@astryxdesign/core/Toast';
import type { Location, LocationId } from '@gaffyard/contracts/location';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/shared/api/api-error';
import { useErrorText } from '@/shared/api/use-error-text';
import { locationMutations } from '../api/location-queries';

interface DeleteLocationDialogProps {
  readonly location: Location | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /**
   * Closes at once, because the list behind it shows the result before the API has answered. Without
   * this, the dialog waits for the answer.
   */
  readonly isOptimistic?: boolean;
  /** The row is about to go, and with it the button that has the focus. */
  readonly onOptimisticRemoval?: (id: LocationId) => void;
  readonly onDeleted?: () => void;
}

export function DeleteLocationDialog({
  location,
  isOpen,
  onClose,
  isOptimistic = false,
  onOptimisticRemoval,
  onDeleted,
}: DeleteLocationDialogProps) {
  const t = useTranslations('locations');
  const errorText = useErrorText();
  const showToast = useToast();
  const remove = useMutation(locationMutations.remove());
  if (!location) {
    return null;
  }
  const { name } = location;

  const confirm = async () => {
    if (isOptimistic) {
      onClose();
      onOptimisticRemoval?.(location.id);
    }
    try {
      // Not the callbacks of `mutate`: they run for the last call only, and several can be on their way.
      await remove.mutateAsync(location);
      showToast({ body: t('removed', { name }) });
      onDeleted?.();
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }
      showToast({ type: 'error', body: t('remove.failed', { name, reason: errorText(error) }) });
    } finally {
      // An optimistic one is closed, or open again for another location.
      if (!isOptimistic) {
        onClose();
      }
    }
  };

  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      title={t('remove.title', { name })}
      description={t('remove.description')}
      cancelLabel={t('remove.cancel')}
      actionLabel={t('remove.confirm')}
      isActionLoading={remove.isPending && !isOptimistic}
      onAction={confirm}
    />
  );
}
