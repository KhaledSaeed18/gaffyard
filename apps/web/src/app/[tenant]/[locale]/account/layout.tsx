import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { WorkspaceShell } from '@/shared/shell/workspace-shell';

/** Nothing here is for search engines. This hides nothing: the API decides who may see what. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { readonly children: ReactNode }) {
  return <WorkspaceShell area="account">{children}</WorkspaceShell>;
}
