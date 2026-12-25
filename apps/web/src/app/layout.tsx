// Only this file may import a stylesheet. When the root layout moves to `[tenant]/[locale]/`, its path
// changes in two places too: the `no-css-import` plugin in biome.json and in the lint fixtures.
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
