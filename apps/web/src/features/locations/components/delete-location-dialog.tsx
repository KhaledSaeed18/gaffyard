'use client';

import type { Location } from '@gaffyard/contracts/location';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { DeleteDialog, type DeleteDialogProps } from '@/shared/delete/delete-dialog';
import { locationMutations } from '../api/location-queries';

type DeleteLocationDialogProps = Omit<DeleteDialogProps<Location>, 'record'> & {
  readonly record: Location | null;
};

export function DeleteLocationDialog({ record, ...props }: DeleteLocationDialogProps) {
  const t = useTranslations('locations');
  const { mutateAsync } = useMutation(locationMutations.remove());
  if (!record) {
    return null;
  }
  const { name } = record;
  return (
    <DeleteDialog
      {...props}
      record={record}
      remove={mutateAsync}
      texts={{
        title: t('remove.title', { name }),
        description: t('remove.description'),
        confirm: t('remove.confirm'),
        cancel: t('remove.cancel'),
        done: t('removed', { name }),
        failed: (reason) => t('remove.failed', { name, reason }),
      }}
    />
  );
}
