'use client';

import { Button } from '@astryxdesign/core/Button';
import { type ComponentType, useState } from 'react';
import { isMockApiInBrowser } from './mock/mock-host';
import type { ResetDemoDataDialogProps } from './reset-demo-data-dialog';

type ResetDemoDataProps = Pick<ResetDemoDataDialogProps, 'tenant' | 'texts'>;

/**
 * Only where the data belongs to one visitor. On the server it would be reset for everybody. The dialog,
 * and with it all that is needed for data, is loaded with the first press, as the command palette is, so
 * the pages without data do not pay for it (DEC-45).
 */
export function ResetDemoData({ tenant, texts }: ResetDemoDataProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [Dialog, setDialog] = useState<ComponentType<ResetDemoDataDialogProps> | null>(null);
  if (!isMockApiInBrowser) {
    return null;
  }
  const open = () => {
    setIsOpen(true);
    if (!Dialog) {
      import('./reset-demo-data-dialog').then(
        ({ ResetDemoDataDialog }) => setDialog(() => ResetDemoDataDialog),
        () => setIsOpen(false),
      );
    }
  };
  return (
    <>
      <Button label={texts.action} isLoading={isOpen && !Dialog} onClick={open} />
      {Dialog && <Dialog tenant={tenant} texts={texts} isOpen={isOpen} onOpenChange={setIsOpen} />}
    </>
  );
}
