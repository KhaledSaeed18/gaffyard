import { getLocaleDirection } from "@astryxdesign/core/i18n";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { locale } from "next/root-params";
import { routing } from "@/i18n/routing";
import { InlineScript } from "@/shared/inline-script";
import { modeScript } from "@/shared/mode-script";
import { Providers } from "@/shared/providers";
import "../globals.css";

export const metadata: Metadata = { title: "Gaffyard core spike (pre-paint)" };

export function generateStaticParams() {
  return routing.locales.map((value) => ({ locale: value }));
}

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const lang = await locale();
  return (
    // The script may add data-theme before hydration; this covers <html>'s own attributes only, not its children.
    <html lang={lang} dir={getLocaleDirection(lang)} suppressHydrationWarning>
      <head>
        <InlineScript html={modeScript} />
      </head>
      <body>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
