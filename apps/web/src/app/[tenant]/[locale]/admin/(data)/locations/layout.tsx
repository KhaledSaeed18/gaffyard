import type { ReactNode } from 'react';
import { ClientMessages } from '@/shared/i18n/client-messages';

export default function LocationsLayout({ children }: { readonly children: ReactNode }) {
  return (
    <ClientMessages namespaces={['locations', 'form', 'apiErrors', 'fieldErrors']}>
      {children}
    </ClientMessages>
  );
}
