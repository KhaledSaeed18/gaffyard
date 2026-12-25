import './globals.css';
import type { Metadata } from 'next';
import { env } from '@/env';
import { Providers } from '@/shared/providers/providers';

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
  title: 'Gaffyard',
  description: 'The platform for cinema and AV equipment rental houses.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
