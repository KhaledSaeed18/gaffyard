import type { ReactNode } from 'react';
import { StorefrontShell } from '@/shared/shell/storefront-shell';

export default function StorefrontLayout({ children }: { readonly children: ReactNode }) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
