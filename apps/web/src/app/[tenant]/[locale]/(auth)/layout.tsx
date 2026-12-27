import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthShell } from '@/shared/shell/auth-shell';

/** Nothing here is for search engines. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { readonly children: ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}
