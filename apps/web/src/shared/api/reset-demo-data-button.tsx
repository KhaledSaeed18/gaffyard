'use client';

import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { isMockApiInBrowser, resetMockApi } from './mock/mock-host';

/** Loaded after the page, but not with the first press: a dialog that is there knows where to return the focus. */
const AlertDialog = dynamic(
  () => import('@astryxdesign/core/AlertDialog').then((module) => module.AlertDialog),
  { ssr: false },
);

interface ResetDemoDataButtonProps {
  readonly texts: {
    readonly action: string;
    readonly title: string;
    readonly description: string;
    readonly cancel: string;
    readonly done: string;
    readonly failed: string;
  };
}

/** Only where the data belongs to one visitor. On the server it would be reset for everybody. */
export function ResetDemoDataButton({ texts }: ResetDemoDataButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const showToast = useToast();
  const client = useQueryClient();
  const reset = useMutation({
    mutationFn: resetMockApi,
    onSuccess: () => {
      showToast({ body: texts.done });
      return client.resetQueries();
    },
    onError: () => {
      showToast({ type: 'error', body: texts.failed });
    },
    onSettled: () => setIsAsking(false),
  });
  if (!isMockApiInBrowser) {
    return null;
  }
  return (
    <>
      <Button label={texts.action} variant="ghost" onClick={() => setIsAsking(true)} />
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        title={texts.title}
        description={texts.description}
        actionLabel={texts.action}
        cancelLabel={texts.cancel}
        isActionLoading={reset.isPending}
        onAction={() => reset.mutate()}
      />
    </>
  );
}
