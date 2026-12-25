import './globals.css';
import type { Metadata } from 'next';
import { Providers } from '@/shared/providers/providers';

export const metadata: Metadata = { title: 'Infra spike' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
