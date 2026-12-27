'use client';

import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { useToast } from '@astryxdesign/core/Toast';
import { useState } from 'react';
import { resetMockApi, startMockApi } from './mock/mock-host';
import type { MockTenant } from './mock/mock-tenant';
import { getQueryClient } from './query-client';

export interface ResetDemoDataDialogProps {
  readonly tenant: MockTenant;
  readonly texts: {
    readonly action: string;
    readonly title: string;
    readonly description: string;
    readonly cancel: string;
    readonly done: string;
    readonly failed: string;
  };
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
}

export function ResetDemoDataDialog(props: ResetDemoDataDialogProps) {
  const { tenant, texts, isOpen, onOpenChange } = props;
  const [isPending, setIsPending] = useState(false);
  const showToast = useToast();
  const reset = async () => {
    setIsPending(true);
    try {
      // On a page without data it does not run yet.
      await startMockApi(tenant);
      await resetMockApi();
      showToast({ body: texts.done });
      getQueryClient().resetQueries();
    } catch (error) {
      console.error('The demo data was not reset.', error);
      showToast({ type: 'error', body: texts.failed });
    } finally {
      setIsPending(false);
      onOpenChange(false);
    }
  };
  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={(next) => {
        // What is on its way cannot be taken back, so the dialog stays until it is over.
        if (!isPending) {
          onOpenChange(next);
        }
      }}
      title={texts.title}
      description={texts.description}
      actionLabel={texts.action}
      cancelLabel={texts.cancel}
      isActionLoading={isPending}
      onAction={reset}
    />
  );
}
